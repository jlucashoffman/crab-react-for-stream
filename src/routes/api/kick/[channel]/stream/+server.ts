import { countCrabs } from '#lib/crab.ts';
import { kickProvider, normalizeKickChannel } from '#lib/server/providers/kick.ts';
import type { RequestHandler } from './$types';

const KEEPALIVE_MS = 20_000;

function formatSse(event: string, data: unknown): string {
	return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export const GET: RequestHandler = async ({ params, url, request }) => {
	let channel: string;
	try {
		channel = normalizeKickChannel(params.channel);
	} catch (err) {
		const message = err instanceof Error ? err.message : 'Canal inválido.';
		return new Response(JSON.stringify({ error: message }), {
			status: 400,
			headers: { 'Content-Type': 'application/json; charset=utf-8' }
		});
	}

	const debug = url.searchParams.get('debug') === '1';
	const encoder = new TextEncoder();

	let cleanedUp = false;
	let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
	let disconnectProvider: (() => void) | null = null;

	const cleanup = () => {
		if (cleanedUp) return;
		cleanedUp = true;

		if (keepAliveTimer) {
			clearInterval(keepAliveTimer);
			keepAliveTimer = null;
		}
		if (disconnectProvider) {
			disconnectProvider();
			disconnectProvider = null;
		}
		request.signal.removeEventListener('abort', cleanup);
	};

	const stream = new ReadableStream<Uint8Array>({
		async start(controller) {
			const safeEnqueue = (chunk: string) => {
				if (cleanedUp) return;
				try {
					controller.enqueue(encoder.encode(chunk));
				} catch {
					cleanup();
				}
			};

			const safeSend = (event: string, data: unknown) => {
				safeEnqueue(formatSse(event, data));
			};

			request.signal.addEventListener('abort', cleanup, { once: true });

			keepAliveTimer = setInterval(() => {
				safeEnqueue(': ping\n\n');
			}, KEEPALIVE_MS);

			safeSend('status', {
				state: 'connecting',
				platform: 'kick',
				channel,
				message: `Conectando ao chat de ${channel}...`
			});

			try {
				const disconnect = await kickProvider.connect(channel, {
					onStatus(status) {
						safeSend('status', status);
					},
					onMessage(msg) {
						const count = countCrabs(msg.content);
						if (count > 0) {
							safeSend('crab', {
								id: msg.id,
								username: msg.username,
								count,
								timestamp: msg.timestamp
							});
						}
						if (debug) {
							safeSend('chat', {
								id: msg.id,
								username: msg.username,
								content: msg.content,
								crabs: count,
								timestamp: msg.timestamp
							});
						}
					}
				});

				if (cleanedUp) {
					disconnect();
				} else {
					disconnectProvider = disconnect;
				}
			} catch (err) {
				const message = err instanceof Error ? err.message : 'Erro ao conectar na Kick.';
				safeSend('status', {
					state: 'error',
					platform: 'kick',
					channel,
					message
				});
				cleanup();
				try {
					controller.close();
				} catch {
					// Stream já encerrado
				}
			}
		},
		cancel() {
			cleanup();
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream; charset=utf-8',
			'Cache-Control': 'no-cache, no-transform',
			Connection: 'keep-alive',
			'X-Accel-Buffering': 'no'
		}
	});
};
