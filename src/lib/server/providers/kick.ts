import { randomUUID } from 'node:crypto';
import WebSocket from 'ws';
import type { ChatProvider, ChatStreamHandlers, ProviderStatus } from './types';

const KICK_ORIGIN = 'https://kick.com';
const KICK_REFERER = 'https://kick.com/';
const FALLBACK_WS_URL = 'wss://realtime.us-east-1.platform.kick.com/connection/websocket';
const CHANNEL_PATTERN = /^[a-z0-9_-]{1,64}$/;
const MAX_SEEN_IDS = 200;
const BASE_RECONNECT_MS = 1000;
const MAX_RECONNECT_MS = 15_000;

const KICK_HEADERS = {
	Accept: 'application/json',
	Origin: KICK_ORIGIN,
	Referer: KICK_REFERER
};

interface KickChannelResponse {
	id?: number;
	slug?: string;
	chatroom?: {
		id?: number;
	};
}

interface KickConnectionEntry {
	provider?: string;
	credentials?: {
		url?: string;
	};
}

interface KickConnectionResponse {
	data?: {
		connections?: KickConnectionEntry[];
	};
}

interface KickAuthResponse {
	data?: {
		token?: string;
	};
}

interface KickChatEventPayload {
	id?: string;
	content?: string;
	created_at?: string;
	sender?: {
		username?: string;
	};
}

interface CentrifugoFrame {
	id?: number;
	connect?: {
		expires?: boolean;
		ttl?: number;
	};
	subscribe?: Record<string, unknown>;
	error?: {
		code?: number;
		message?: string;
	};
	push?: {
		channel?: string;
		pub?: {
			data?: {
				event?: string;
				data?: string | KickChatEventPayload;
			};
		};
	};
}

/**
 * Normaliza e valida o slug de um canal da Kick.
 * Lança erro se o nome contiver caracteres inválidos.
 */
export function normalizeKickChannel(raw: string): string {
	const cleaned = raw.trim().replace(/^@+/, '').toLowerCase();
	if (!CHANNEL_PATTERN.test(cleaned)) {
		throw new Error('Nome de canal da Kick inválido. Use apenas letras, números, "_" ou "-".');
	}
	return cleaned;
}

async function resolveKickChannel(slug: string): Promise<{
	channelId: number;
	chatroomId: number;
	slug: string;
}> {
	const res = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}`, {
		headers: KICK_HEADERS
	});

	if (res.status === 404) {
		throw new Error(`Canal "${slug}" não encontrado na Kick.`);
	}
	if (!res.ok) {
		throw new Error(`Falha ao consultar canal "${slug}" na Kick (HTTP ${res.status}).`);
	}

	const data = (await res.json()) as KickChannelResponse;
	const channelId = data.id;
	const chatroomId = data.chatroom?.id;

	if (typeof channelId !== 'number' || typeof chatroomId !== 'number') {
		throw new Error(`Resposta inesperada da Kick para o canal "${slug}".`);
	}

	return {
		channelId,
		chatroomId,
		slug: data.slug ?? slug
	};
}

async function negotiateWsUrl(channelId: number, clientId: string): Promise<string> {
	try {
		const res = await fetch(
			`https://web.kick.com/api/v1/realtime/channels/${channelId}/chat/connection`,
			{
				method: 'POST',
				headers: {
					...KICK_HEADERS,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({
					client: { id: clientId, type: 'web' },
					capabilities: {
						accepted_providers: [{ provider: 'centrifugo' }, { provider: 'pusher' }]
					}
				})
			}
		);

		if (!res.ok) return FALLBACK_WS_URL;

		const json = (await res.json()) as KickConnectionResponse;
		const centrifugo = json.data?.connections?.find((c) => c.provider === 'centrifugo');
		return centrifugo?.credentials?.url || FALLBACK_WS_URL;
	} catch {
		return FALLBACK_WS_URL;
	}
}

async function fetchRealtimeToken(clientId: string): Promise<string> {
	const res = await fetch('https://web.kick.com/api/v1/realtime/auth/connection', {
		method: 'POST',
		headers: {
			...KICK_HEADERS,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({ client_id: clientId })
	});

	if (!res.ok) {
		throw new Error(`Falha ao obter token de tempo real da Kick (HTTP ${res.status}).`);
	}

	const json = (await res.json()) as KickAuthResponse;
	const token = json.data?.token;
	if (!token) {
		throw new Error('Token de tempo real ausente na resposta da Kick.');
	}
	return token;
}

export const kickProvider: ChatProvider = {
	platform: 'kick',

	async connect(rawChannel: string, handlers: ChatStreamHandlers): Promise<() => void> {
		const channel = normalizeKickChannel(rawChannel);
		const seenIds = new Set<string>();
		const seenOrder: string[] = [];

		let disposed = false;
		let ws: WebSocket | null = null;
		let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
		let refreshTimer: ReturnType<typeof setTimeout> | null = null;
		let attempt = 0;
		let nextCommandId = 1;

		const emitStatus = (state: ProviderStatus['state'], message?: string) => {
			if (disposed) return;
			handlers.onStatus?.({
				state,
				platform: 'kick',
				channel,
				...(message ? { message } : {})
			});
		};

		const rememberId = (id: string): boolean => {
			if (seenIds.has(id)) return false;
			seenIds.add(id);
			seenOrder.push(id);
			if (seenOrder.length > MAX_SEEN_IDS) {
				const oldest = seenOrder.shift();
				if (oldest) seenIds.delete(oldest);
			}
			return true;
		};

		const clearTimers = () => {
			if (reconnectTimer) {
				clearTimeout(reconnectTimer);
				reconnectTimer = null;
			}
			if (refreshTimer) {
				clearTimeout(refreshTimer);
				refreshTimer = null;
			}
		};

		const closeSocket = () => {
			if (!ws) return;
			const current = ws;
			ws = null;
			current.removeAllListeners();
			try {
				if (current.readyState === WebSocket.OPEN || current.readyState === WebSocket.CONNECTING) {
					current.close();
				}
			} catch {
				// Ignora erro ao encerrar socket já finalizado
			}
		};

		const scheduleReconnect = (reason: string) => {
			if (disposed || reconnectTimer) return;
			const delay = Math.min(BASE_RECONNECT_MS * 2 ** attempt, MAX_RECONNECT_MS);
			attempt += 1;
			emitStatus('reconnecting', `${reason} Reconectando em ${Math.round(delay / 1000)}s...`);
			reconnectTimer = setTimeout(() => {
				reconnectTimer = null;
				void openConnection();
			}, delay);
		};

		const scheduleTokenRefresh = (socket: WebSocket, clientId: string, ttlSeconds: number) => {
			if (refreshTimer) {
				clearTimeout(refreshTimer);
				refreshTimer = null;
			}
			const waitMs = Math.max((ttlSeconds - 90) * 1000, 30_000);
			refreshTimer = setTimeout(async () => {
				refreshTimer = null;
				if (disposed || ws !== socket || socket.readyState !== WebSocket.OPEN) return;
				try {
					const newToken = await fetchRealtimeToken(clientId);
					if (disposed || ws !== socket || socket.readyState !== WebSocket.OPEN) return;
					const refreshId = nextCommandId++;
					socket.send(JSON.stringify({ id: refreshId, refresh: { token: newToken } }));
				} catch {
					// Caso o refresh falhe, fecha para disparar reconexão limpa
					closeSocket();
					scheduleReconnect('Falha ao renovar token.');
				}
			}, waitMs);
		};

		const handleChatEvent = (payload: string | KickChatEventPayload | undefined) => {
			if (!payload) return;
			let parsed: KickChatEventPayload;
			if (typeof payload === 'string') {
				try {
					parsed = JSON.parse(payload) as KickChatEventPayload;
				} catch {
					return;
				}
			} else {
				parsed = payload;
			}

			const content = typeof parsed.content === 'string' ? parsed.content : '';
			const id = parsed.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
			if (!rememberId(id)) return;

			handlers.onMessage({
				id,
				platform: 'kick',
				channel,
				username: parsed.sender?.username ?? 'anônimo',
				content,
				timestamp: parsed.created_at ?? new Date().toISOString()
			});
		};

		const openConnection = async () => {
			if (disposed) return;

			closeSocket();
			if (refreshTimer) {
				clearTimeout(refreshTimer);
				refreshTimer = null;
			}

			emitStatus(attempt === 0 ? 'connecting' : 'reconnecting');

			try {
				const clientId = randomUUID();
				const [{ channelId, chatroomId }, token] = await Promise.all([
					resolveKickChannel(channel),
					fetchRealtimeToken(clientId)
				]);
				const wsUrl = await negotiateWsUrl(channelId, clientId);

				if (disposed) return;

				const socket = new WebSocket(wsUrl, {
					headers: {
						Origin: KICK_ORIGIN
					}
				});
				ws = socket;

				const connectId = nextCommandId++;
				const subscribeId = nextCommandId++;
				const chatChannel = `chatrooms.${chatroomId}.v2`;

				socket.on('open', () => {
					if (disposed || ws !== socket) return;
					socket.send(
						JSON.stringify({
							id: connectId,
							connect: { token, name: 'js' }
						})
					);
				});

				socket.on('message', (raw) => {
					if (disposed || ws !== socket) return;
					const text = typeof raw === 'string' ? raw : raw.toString('utf8');
					const lines = text.split('\n');

					for (const line of lines) {
						const trimmed = line.trim();
						if (!trimmed) continue;

						let frame: CentrifugoFrame;
						try {
							frame = JSON.parse(trimmed) as CentrifugoFrame;
						} catch {
							continue;
						}

						// Ping/Pong obrigatório do protocolo Centrifugo
						if (Object.keys(frame).length === 0) {
							if (socket.readyState === WebSocket.OPEN) {
								socket.send('{}');
							}
							continue;
						}

						if (frame.id === connectId && frame.connect) {
							attempt = 0;
							if (frame.connect.expires && typeof frame.connect.ttl === 'number') {
								scheduleTokenRefresh(socket, clientId, frame.connect.ttl);
							}
							socket.send(
								JSON.stringify({
									id: subscribeId,
									subscribe: { channel: chatChannel }
								})
							);
							continue;
						}

						if (frame.id === subscribeId && frame.subscribe) {
							emitStatus('connected', `Conectado ao chat de ${channel}`);
							continue;
						}

						if (frame.error) {
							emitStatus('error', frame.error.message ?? `Erro Centrifugo (${frame.error.code})`);
							continue;
						}

						const pubEvent = frame.push?.pub?.data;
						if (
							pubEvent?.event === 'App\\Events\\ChatMessageEvent' ||
							pubEvent?.event === 'App\\Events\\ChatMessageSentEvent'
						) {
							handleChatEvent(pubEvent.data);
						}
					}
				});

				socket.on('error', (err) => {
					if (disposed || ws !== socket) return;
					closeSocket();
					scheduleReconnect(err.message || 'Erro no WebSocket da Kick.');
				});

				socket.on('close', (code) => {
					if (disposed || ws !== socket) return;
					closeSocket();
					scheduleReconnect(`Conexão encerrada (código ${code}).`);
				});
			} catch (err) {
				const message = err instanceof Error ? err.message : 'Erro ao conectar na Kick.';
				// Não tenta reconectar em loop se o canal simplesmente não existe
				if (message.includes('não encontrado') || message.includes('inválido')) {
					emitStatus('error', message);
					return;
				}
				scheduleReconnect(message);
			}
		};

		void openConnection();

		return () => {
			disposed = true;
			clearTimers();
			closeSocket();
		};
	}
};
