<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteMap } from 'svelte/reactivity';
	import { CRAB_EMOJI, createCrabParticle, createCrabQueue, type CrabParticle } from '#lib/crab.ts';

	interface Props {
		sizeScale?: number;
		maxActive?: number;
		maxQueue?: number;
		spawnIntervalMs?: number;
	}

	let { sizeScale = 1, maxActive = 30, maxQueue = 200, spawnIntervalMs = 180 }: Props = $props();

	let crabs = $state<CrabParticle[]>([]);
	const activeTimers = new SvelteMap<string, ReturnType<typeof setTimeout>>();
	let lastYPercent: number | undefined;

	function removeCrab(id: string) {
		if (!crabs.some((c) => c.id === id)) return;

		const timer = activeTimers.get(id);
		if (timer) {
			clearTimeout(timer);
			activeTimers.delete(id);
		}
		crabs = crabs.filter((c) => c.id !== id);
		queue.release();
	}

	function launchOne() {
		const particle = createCrabParticle({ avoidY: lastYPercent, sizeScale });
		lastYPercent = particle.yPercent;
		crabs = [...crabs, particle];

		const fallbackTimer = setTimeout(() => {
			removeCrab(particle.id);
		}, particle.durationMs + 1000);
		activeTimers.set(particle.id, fallbackTimer);
	}

	const queue = createCrabQueue({
		get maxActive() {
			return maxActive;
		},
		get maxQueue() {
			return maxQueue;
		},
		get spawnIntervalMs() {
			return spawnIntervalMs;
		},
		onSpawn: launchOne
	});

	export function enqueue(count = 1) {
		queue.enqueue(count);
	}

	onMount(() => {
		return () => {
			for (const timer of activeTimers.values()) {
				clearTimeout(timer);
			}
			activeTimers.clear();
			queue.clear();
		};
	});
</script>

<div class="crab-layer" aria-hidden="true">
	{#each crabs as crab (crab.id)}
		<div
			class="crab-track"
			style:--y={`${crab.yPercent}vh`}
			style:--duration={`${crab.durationMs}ms`}
			onanimationend={(event) => {
				if (event.target === event.currentTarget) {
					removeCrab(crab.id);
				}
			}}
		>
			<span
				class="crab-emoji"
				style:--size={`${crab.sizePx}px`}
				style:--tilt={`${crab.tiltDeg}deg`}
				style:--steer-duration={`${crab.steerDurationMs}ms`}
				style:--steer-delay={`${crab.steerDelayMs}ms`}
			>
				{CRAB_EMOJI}
			</span>
		</div>
	{/each}
</div>

<style>
	.crab-layer {
		position: fixed;
		inset: 0;
		pointer-events: none;
		overflow: hidden;
		z-index: 9999;
	}

	.crab-track {
		position: fixed;
		top: var(--y);
		left: 100vw;
		pointer-events: none;
		will-change: transform, opacity;
		animation: crab-glide var(--duration) linear forwards;
	}

	.crab-emoji {
		display: inline-block;
		font-size: var(--size);
		line-height: 1;
		user-select: none;
		transform-origin: center center;
		will-change: transform;
		filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.28));
		animation: crab-steer var(--steer-duration) ease-in-out var(--steer-delay) infinite alternate;
	}

	@keyframes crab-glide {
		0% {
			transform: translate3d(0, 0, 0) scale(0.85);
			opacity: 0;
		}
		6% {
			transform: translate3d(-7vw, 0, 0) scale(1);
			opacity: 1;
		}
		92% {
			transform: translate3d(-108vw, 0, 0) scale(1);
			opacity: 1;
		}
		100% {
			transform: translate3d(-118vw, 0, 0) scale(0.92);
			opacity: 0;
		}
	}

	@keyframes crab-steer {
		0% {
			transform: rotate(calc(var(--tilt) * -1));
		}
		100% {
			transform: rotate(var(--tilt));
		}
	}
</style>
