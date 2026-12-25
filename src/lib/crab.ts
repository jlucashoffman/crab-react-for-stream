export const CRAB_EMOJI = '🦀';

const CRAB_REGEX = /\u{1F980}/gu;

export interface CrabParticle {
	id: string;
	xPercent: number;
	sizePx: number;
	durationMs: number;
	swayPx: number;
	swayDurationMs: number;
	swayDelayMs: number;
	tiltDeg: number;
}

export interface CreateCrabOptions {
	baseX?: number;
	sizeScale?: number;
}

function randomBetween(min: number, max: number): number {
	return min + Math.random() * (max - min);
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

let particleSeq = 0;

/**
 * Conta quantos emojis de caranguejo (🦀) existem na mensagem, limitado por `maxPerMessage`.
 */
export function countCrabs(content: string, maxPerMessage = 5): number {
	if (!content || maxPerMessage <= 0) return 0;
	const matches = content.match(CRAB_REGEX);
	if (!matches) return 0;
	return Math.min(matches.length, maxPerMessage);
}

/**
 * Gera os parâmetros visuais e físicos de uma partícula de caranguejo subindo estilo Google Meet.
 */
export function createCrabParticle(options?: CreateCrabOptions): CrabParticle {
	const rawX =
		options?.baseX !== undefined
			? options.baseX + randomBetween(-6, 6)
			: randomBetween(8, 88);
	const xPercent = Math.round(clamp(rawX, 8, 88) * 100) / 100;
	const scale = clamp(options?.sizeScale ?? 1, 0.5, 3);
	const sizePx = Math.round(randomBetween(48, 66) * scale);
	const durationMs = Math.round(randomBetween(3400, 4800));
	const swayPx = Math.round(randomBetween(24, 48));
	const swayDurationMs = Math.round(randomBetween(1100, 1900));
	const swayDelayMs = -Math.round(Math.random() * swayDurationMs * 2);
	const tiltDeg = Math.round(randomBetween(10, 18));

	particleSeq += 1;
	const id = `crab-${Date.now().toString(36)}-${particleSeq}`;

	return {
		id,
		xPercent,
		sizePx,
		durationMs,
		swayPx,
		swayDurationMs,
		swayDelayMs,
		tiltDeg
	};
}
