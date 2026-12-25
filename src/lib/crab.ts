export const CRAB_EMOJI = '🦀';

export interface CrabParticle {
	id: string;
	yPercent: number;
	sizePx: number;
	durationMs: number;
	tiltDeg: number;
	steerDurationMs: number;
	steerDelayMs: number;
}

export interface CreateCrabOptions {
	avoidY?: number;
	sizeScale?: number;
}

export interface CrabQueueOptions {
	maxActive?: number;
	maxQueue?: number;
	spawnIntervalMs?: number;
	onSpawn: () => void;
	now?: () => number;
	schedule?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
	cancel?: (timer: ReturnType<typeof setTimeout>) => void;
}

export interface CrabQueue {
	enqueue: (count?: number) => void;
	release: () => void;
	clear: () => void;
	getStats: () => { active: number; queued: number };
}

function randomBetween(min: number, max: number): number {
	return min + Math.random() * (max - min);
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

let particleSeq = 0;

/**
 * Indica se a mensagem contém pelo menos um emoji de caranguejo (🦀).
 * Mesmo que a mensagem tenha 100 caranguejos, contabiliza apenas uma reação.
 */
export function hasCrab(content: string): boolean {
	return Boolean(content) && content.includes(CRAB_EMOJI);
}

/**
 * Gera os parâmetros visuais e físicos de uma partícula de caranguejo
 * atravessando a tela da direita para a esquerda girando como um volante.
 */
export function createCrabParticle(options?: CreateCrabOptions): CrabParticle {
	let yPercent = randomBetween(8, 86);
	if (options?.avoidY !== undefined) {
		for (let i = 0; i < 6; i++) {
			if (Math.abs(yPercent - options.avoidY) >= 12) break;
			yPercent = randomBetween(8, 86);
		}
	}
	yPercent = Math.round(clamp(yPercent, 8, 86) * 100) / 100;

	const scale = clamp(options?.sizeScale ?? 1, 0.5, 3);
	const sizePx = Math.round(randomBetween(48, 66) * scale);
	const durationMs = Math.round(randomBetween(4200, 6000));
	const tiltDeg = Math.round(randomBetween(14, 22));
	const steerDurationMs = Math.round(randomBetween(450, 720));
	const steerDelayMs = -Math.round(Math.random() * steerDurationMs * 2);

	particleSeq += 1;
	const id = `crab-${Date.now().toString(36)}-${particleSeq}`;

	return {
		id,
		yPercent,
		sizePx,
		durationMs,
		tiltDeg,
		steerDurationMs,
		steerDelayMs
	};
}

/**
 * Fila FIFO para cadenciar múltiplos caranguejos sem saturar a tela.
 */
export function createCrabQueue(options: CrabQueueOptions): CrabQueue {
	const maxActive = Math.max(1, options.maxActive ?? 30);
	const maxQueue = Math.max(1, options.maxQueue ?? 200);
	const spawnIntervalMs = Math.max(0, options.spawnIntervalMs ?? 180);
	const now = options.now ?? (() => Date.now());
	const schedule = options.schedule ?? ((fn, ms) => setTimeout(fn, ms));
	const cancel = options.cancel ?? ((timer) => clearTimeout(timer));

	let active = 0;
	let queued = 0;
	let lastSpawnAt: number | null = null;
	let timer: ReturnType<typeof setTimeout> | null = null;

	const scheduleDrain = (delayMs: number) => {
		if (timer !== null) return;
		timer = schedule(() => {
			timer = null;
			drain();
		}, delayMs);
	};

	const drain = () => {
		if (queued <= 0 || active >= maxActive) return;

		const current = now();
		if (lastSpawnAt !== null && spawnIntervalMs > 0) {
			const elapsed = current - lastSpawnAt;
			if (elapsed < spawnIntervalMs) {
				scheduleDrain(spawnIntervalMs - elapsed);
				return;
			}
		}

		queued -= 1;
		active += 1;
		lastSpawnAt = current;
		options.onSpawn();

		if (queued > 0 && active < maxActive) {
			scheduleDrain(spawnIntervalMs);
		}
	};

	return {
		enqueue(count = 1) {
			const amount = Math.max(0, Math.floor(count));
			if (amount === 0) return;
			queued = Math.min(queued + amount, maxQueue);
			drain();
		},
		release() {
			active = Math.max(0, active - 1);
			drain();
		},
		clear() {
			if (timer !== null) {
				cancel(timer);
				timer = null;
			}
			active = 0;
			queued = 0;
			lastSpawnAt = null;
		},
		getStats() {
			return { active, queued };
		}
	};
}
