<script lang="ts">
	import { page } from '$app/state';
	import { CRAB_EMOJI } from '#lib/crab.ts';
	import CrabOverlay from '#lib/components/CrabOverlay.svelte';

	let channelInput = $state('');
	let copied = $state(false);
	let overlay = $state<ReturnType<typeof CrabOverlay>>();

	const cleanChannel = $derived(channelInput.trim().replace(/^@+/, '').toLowerCase());
	const isValid = $derived(/^[a-z0-9_-]{1,64}$/.test(cleanChannel));
	const overlayPath = $derived(isValid ? `/kick/${encodeURIComponent(cleanChannel)}` : '');
	const obsUrl = $derived(isValid ? `${page.url.origin}${overlayPath}` : '');

	async function copyObsUrl() {
		if (!obsUrl) return;
		try {
			await navigator.clipboard.writeText(obsUrl);
			copied = true;
			setTimeout(() => {
				copied = false;
			}, 2000);
		} catch {
			copied = false;
		}
	}
</script>

<svelte:head>
	<title>{CRAB_EMOJI} Crab Overlay · Kick</title>
</svelte:head>

<CrabOverlay bind:this={overlay} />

<main class="shell">
	<section class="card">
		<div class="eyebrow">OBS Browser Source · Kick</div>
		<h1>{CRAB_EMOJI} Crab Overlay</h1>
		<p class="subtitle">
			Cada mensagem com {CRAB_EMOJI} no chat ao vivo da Kick envia 1 caranguejo (com fila) que
			atravessa a tela da direita para a esquerda girando como um volante.
		</p>

		<label class="field">
			<span>Canal da Kick</span>
			<input
				type="text"
				placeholder="seu-canal"
				bind:value={channelInput}
				autocomplete="off"
				spellcheck="false"
			/>
		</label>

		{#if isValid}
			<div class="url-box">
				<code>{obsUrl}</code>
				<button type="button" onclick={copyObsUrl}>
					{copied ? 'Copiado!' : 'Copiar link OBS'}
				</button>
			</div>

			<div class="actions">
				<a class="btn primary" href={overlayPath}>Abrir Overlay</a>
				<a class="btn" href={`${overlayPath}?debug=1`}>Abrir com Debug</a>
				<button type="button" class="btn" onclick={() => overlay?.enqueue(3)}>
					Testar animação {CRAB_EMOJI}
				</button>
			</div>
		{:else}
			<div class="actions">
				<button type="button" class="btn primary" onclick={() => overlay?.enqueue(3)}>
					Testar animação {CRAB_EMOJI}
				</button>
			</div>
			{#if cleanChannel.length > 0}
				<p class="hint error">Use apenas letras, números, "_" ou "-".</p>
			{:else}
				<p class="hint">Digite o slug do canal para gerar o link pronto pro OBS.</p>
			{/if}
		{/if}
	</section>
</main>

<style>
	.shell {
		min-height: 100vh;
		width: 100%;
		display: grid;
		place-items: center;
		padding: 24px;
		background: #0f1115;
		color: #f5f7fa;
	}

	.card {
		width: min(560px, 100%);
		padding: 32px;
		border-radius: 18px;
		background: #171a21;
		border: 1px solid rgba(255, 255, 255, 0.08);
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
	}

	.eyebrow {
		display: inline-block;
		margin-bottom: 10px;
		padding: 4px 10px;
		border-radius: 999px;
		background: rgba(83, 252, 24, 0.12);
		color: #53fc18;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.03em;
	}

	h1 {
		margin: 0 0 10px;
		font-size: 30px;
		line-height: 1.15;
	}

	.subtitle {
		margin: 0 0 24px;
		color: #9ca3af;
		font-size: 15px;
		line-height: 1.5;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-bottom: 16px;
	}

	.field span {
		font-size: 13px;
		font-weight: 600;
		color: #e5e7eb;
	}

	.field input {
		width: 100%;
		padding: 12px 14px;
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		background: #0f1115;
		color: #f5f7fa;
		font-size: 15px;
		outline: none;
	}

	.field input:focus {
		border-color: #53fc18;
	}

	.url-box {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 12px;
		border-radius: 10px;
		background: #0f1115;
		border: 1px solid rgba(255, 255, 255, 0.1);
		margin-bottom: 16px;
	}

	.url-box code {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 13px;
		color: #53fc18;
	}

	.url-box button {
		cursor: pointer;
		flex-shrink: 0;
		border: none;
		border-radius: 8px;
		padding: 8px 12px;
		background: #53fc18;
		color: #0b0e0a;
		font-weight: 700;
		font-size: 12px;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
	}

	.btn {
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 10px 14px;
		border-radius: 10px;
		border: 1px solid rgba(255, 255, 255, 0.14);
		background: rgba(255, 255, 255, 0.06);
		color: #f5f7fa;
		text-decoration: none;
		font-size: 14px;
		font-weight: 600;
	}

	.btn:hover {
		background: rgba(255, 255, 255, 0.12);
	}

	.btn.primary {
		border-color: transparent;
		background: #53fc18;
		color: #0b0e0a;
	}

	.btn.primary:hover {
		filter: brightness(1.06);
	}

	.hint {
		margin: 12px 0 0;
		font-size: 13px;
		color: #9ca3af;
	}

	.hint.error {
		color: #f87171;
	}
</style>
