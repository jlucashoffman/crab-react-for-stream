<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { CRAB_EMOJI } from '#lib/crab.ts';
	import CrabOverlay from '#lib/components/CrabOverlay.svelte';

	interface StatusPayload {
		state: 'connecting' | 'connected' | 'reconnecting' | 'error';
		platform?: string;
		channel?: string;
		message?: string;
	}

	interface CrabEventPayload {
		id: string;
		username: string;
		count: number;
		timestamp: string;
	}

	interface ChatLogEntry {
		id: string;
		username: string;
		content: string;
		crabs: number;
	}

	const channel = $derived((page.params.channel ?? '').trim());
	const debug = $derived(page.url.searchParams.get('debug') === '1');
	const demo = $derived(page.url.searchParams.get('demo') === '1');
	const sizeScale = $derived.by(() => {
		const raw = Number(page.url.searchParams.get('size'));
		return Number.isFinite(raw) && raw > 0 ? Math.min(Math.max(raw, 0.5), 3) : 1;
	});
	const streamUrl = $derived(
		channel ? `/api/kick/${encodeURIComponent(channel)}/stream${debug ? '?debug=1' : ''}` : ''
	);

	let overlay = $state<ReturnType<typeof CrabOverlay>>();
	let status = $state<StatusPayload>({ state: 'connecting' });
	let totalCrabs = $state(0);
	let recentMessages = $state<ChatLogEntry[]>([]);

	onMount(() => {
		if (demo) {
			overlay?.spawn(3);
		}
	});

	function connectStream(url: string, currentChannel: string, isDebug: boolean): () => void {
		const eventSource = new EventSource(url);

		eventSource.addEventListener('status', (event) => {
			try {
				status = JSON.parse((event as MessageEvent<string>).data) as StatusPayload;
			} catch {
				// Ignora frame malformado
			}
		});

		eventSource.addEventListener('crab', (event) => {
			try {
				const payload = JSON.parse((event as MessageEvent<string>).data) as CrabEventPayload;
				const count = Math.max(1, Number(payload.count) || 1);
				totalCrabs += count;
				overlay?.spawn(count);
			} catch {
				// Ignora frame malformado
			}
		});

		if (isDebug) {
			eventSource.addEventListener('chat', (event) => {
				try {
					const payload = JSON.parse((event as MessageEvent<string>).data) as ChatLogEntry;
					recentMessages = [payload, ...recentMessages].slice(0, 5);
				} catch {
					// Ignora frame malformado
				}
			});
		}

		eventSource.onerror = () => {
			status = {
				state: 'reconnecting',
				platform: 'kick',
				channel: currentChannel,
				message: 'Stream SSE interrompido. Reconectando...'
			};
		};

		return () => {
			eventSource.close();
		};
	}

	$effect(() => {
		if (!streamUrl) return;
		return connectStream(streamUrl, channel, debug);
	});
</script>

<svelte:head>
	<title>{CRAB_EMOJI} {channel} · Kick</title>
</svelte:head>

<CrabOverlay bind:this={overlay} {sizeScale} />

{#if debug}
	<aside class="debug-panel">
		<div class="debug-header">
			<span class={`dot dot-${status.state}`}></span>
			<strong>kick/{channel}</strong>
			<span class="badge">{CRAB_EMOJI} {totalCrabs}</span>
		</div>

		<p class="debug-status">{status.message ?? status.state}</p>

		<div class="debug-actions">
			<button type="button" onclick={() => overlay?.spawn(1)}>Testar {CRAB_EMOJI}</button>
			<button type="button" onclick={() => overlay?.spawn(3)}>Rajada x3</button>
		</div>

		{#if recentMessages.length > 0}
			<ul class="debug-log">
				{#each recentMessages as msg (msg.id)}
					<li class={{ 'has-crab': msg.crabs > 0 }}>
						<span class="user">{msg.username}:</span>
						<span class="text">{msg.content}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</aside>
{/if}

<style>
	.debug-panel {
		position: fixed;
		top: 16px;
		left: 16px;
		z-index: 10000;
		width: min(360px, calc(100vw - 32px));
		padding: 12px 14px;
		border-radius: 12px;
		background: rgba(15, 17, 21, 0.88);
		border: 1px solid rgba(255, 255, 255, 0.14);
		color: #f5f7fa;
		font-size: 13px;
		backdrop-filter: blur(8px);
		box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
	}

	.debug-header {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.badge {
		margin-left: auto;
		padding: 2px 8px;
		border-radius: 999px;
		background: rgba(83, 252, 24, 0.16);
		color: #53fc18;
		font-weight: 600;
	}

	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		flex-shrink: 0;
		background: #94a3b8;
	}

	.dot-connected {
		background: #53fc18;
		box-shadow: 0 0 8px #53fc18;
	}

	.dot-connecting,
	.dot-reconnecting {
		background: #f59e0b;
	}

	.dot-error {
		background: #ef4444;
	}

	.debug-status {
		margin: 6px 0 10px;
		color: #cbd5e1;
		font-size: 12px;
	}

	.debug-actions {
		display: flex;
		gap: 8px;
	}

	.debug-actions button {
		cursor: pointer;
		border: 1px solid rgba(255, 255, 255, 0.18);
		border-radius: 8px;
		padding: 6px 10px;
		background: rgba(255, 255, 255, 0.08);
		color: #f5f7fa;
		font-size: 12px;
		font-weight: 600;
	}

	.debug-actions button:hover {
		background: rgba(255, 255, 255, 0.16);
	}

	.debug-log {
		list-style: none;
		margin: 10px 0 0;
		padding: 8px 0 0;
		border-top: 1px solid rgba(255, 255, 255, 0.1);
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.debug-log li {
		font-size: 12px;
		color: #cbd5e1;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.debug-log li.has-crab {
		color: #53fc18;
	}

	.debug-log .user {
		font-weight: 600;
		margin-right: 4px;
	}
</style>
