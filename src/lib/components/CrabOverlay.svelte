<script lang="ts">
	import { onMount } from 'svelte';
	import { SvelteMap, SvelteSet } from 'svelte/reactivity';
	import { CRAB_EMOJI, createCrabParticle, type CrabParticle } from '#lib/crab.ts';

	interface Props {
		sizeScale?: number;
		maxActive?: number;
	}

	let { sizeScale = 1, maxActive = 60 }: Props = $props();

	let crabs = $state<CrabParticle[]>([]);
	const activeTimers = new SvelteMap<string, ReturnType<typeof setTimeout>>();
	const staggerTimers = new SvelteSet<ReturnType<typeof setTimeout>>();

	function removeCrab(id: string) {
		const timer = activeTimers.get(id);
		if (timer) {
			clearTimeout(timer);
			activeTimers.delete(id);
		}
		if (crabs.some((c) => c.id === id)) {
			crabs = crabs.filter((c) => c.id !== id);
		}
	}

	function addOne(baseX?: number) {
		const particle = createCrabParticle({ baseX, sizeScale });
		const limit = Math.max(1, maxActive);

		if (crabs.length >= limit) {
			const overflow = crabs.slice(0, crabs.length - limit + 1);
			for (const old of overflow) {
				const oldTimer = activeTimers.get(old.id);
				if (oldTimer) {
					clearTimeout(oldTimer);
					activeTimers.delete(old.id);
				}
			}
			crabs = [...crabs.slice(-(limit - 1)), particle];
		} else {
			crabs = [...crabs, particle];
		}

		const fallbackTimer = setTimeout(() => {
			removeCrab(particle.id);
		}, particle.durationMs + 1000);
		activeTimers.set(particle.id, fallbackTimer);
	}

	export function spawn(count = 1) {
		const safeCount = Math.max(0, Math.min(Math.floor(count), 10));
		if (safeCount === 0) return;

		const baseX = safeCount > 1 ? 14 + Math.random() * 68 : undefined;

		for (let i = 0; i < safeCount; i++) {
			if (i === 0) {
				addOne(baseX);
			} else {
				const timer = setTimeout(() => {
					staggerTimers.delete(timer);
					addOne(baseX);
				}, i * 130);
				staggerTimers.add(timer);
			}
		}
	}

	onMount(() => {
		return () => {
			for (const timer of staggerTimers) {
				clearTimeout(timer);
			}
			staggerTimers.clear();
			for (const timer of activeTimers.values()) {
				clearTimeout(timer);
			}
			activeTimers.clear();
		};
	});
</script>

<div class="crab-layer" aria-hidden="true">
	{#each crabs as crab (crab.id)}
		<div
			class="crab-track"
			style:--x={`${crab.xPercent}%`}
			style:--duration={`${crab.durationMs}ms`}
			onanimationend={(event) => {
				if (event.target === event.currentTarget) {
					removeCrab(crab.id);
				}
			}}
		>
			<span
				class="crab-sway"
				style:--size={`${crab.sizePx}px`}
				style:--sway={`${crab.swayPx}px`}
				style:--sway-duration={`${crab.swayDurationMs}ms`}
				style:--sway-delay={`${crab.swayDelayMs}ms`}
				style:--tilt={`${crab.tiltDeg}deg`}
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
		bottom: -10vh;
		left: var(--x);
		pointer-events: none;
		will-change: transform, opacity;
		animation: crab-rise var(--duration) cubic-bezier(0.22, 0.61, 0.36, 1) forwards;
	}

	.crab-sway {
		display: inline-block;
		font-size: var(--size);
		line-height: 1;
		user-select: none;
		will-change: transform;
		filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.28));
		animation: crab-sway var(--sway-duration) ease-in-out var(--sway-delay) infinite alternate;
	}

	@keyframes crab-rise {
		0% {
			transform: translate3d(0, 0, 0) scale(0.35);
			opacity: 0;
		}
		10% {
			transform: translate3d(0, -11vh, 0) scale(1.14);
			opacity: 1;
		}
		18% {
			transform: translate3d(0, -20vh, 0) scale(1);
			opacity: 1;
		}
		82% {
			transform: translate3d(0, -92vh, 0) scale(1);
			opacity: 1;
		}
		100% {
			transform: translate3d(0, -116vh, 0) scale(0.9);
			opacity: 0;
		}
	}

	@keyframes crab-sway {
		0% {
			transform: translateX(calc(var(--sway) * -1)) rotate(calc(var(--tilt) * -1));
		}
		100% {
			transform: translateX(var(--sway)) rotate(var(--tilt));
		}
	}
</style>
