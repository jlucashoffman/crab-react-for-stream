import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CRAB_EMOJI, createCrabParticle, createCrabQueue, hasCrab } from './crab.ts';

describe('hasCrab', () => {
	it('retorna false para mensagens sem caranguejo', () => {
		assert.equal(hasCrab(''), false);
		assert.equal(hasCrab('salve chat!'), false);
		assert.equal(hasCrab('camarão e lagosta 🦞🦐'), false);
	});

	it('retorna true para um ou cem caranguejos (1 reação por mensagem)', () => {
		assert.equal(hasCrab(CRAB_EMOJI), true);
		assert.equal(hasCrab(`manda o siri ${CRAB_EMOJI} aí`), true);
		assert.equal(hasCrab(CRAB_EMOJI.repeat(100)), true);
	});
});

describe('createCrabParticle', () => {
	it('gera parâmetros dentro dos limites esperados', () => {
		const ids = new Set<string>();
		for (let i = 0; i < 100; i++) {
			const p = createCrabParticle();
			assert.ok(!ids.has(p.id), 'id deve ser único');
			ids.add(p.id);

			assert.ok(p.yPercent >= 8 && p.yPercent <= 86, `yPercent fora do range: ${p.yPercent}`);
			assert.ok(p.sizePx >= 48 && p.sizePx <= 66, `sizePx fora do range: ${p.sizePx}`);
			assert.ok(
				p.durationMs >= 4200 && p.durationMs <= 6000,
				`durationMs fora do range: ${p.durationMs}`
			);
			assert.ok(p.tiltDeg >= 14 && p.tiltDeg <= 22, `tiltDeg fora do range: ${p.tiltDeg}`);
			assert.ok(
				p.steerDurationMs >= 450 && p.steerDurationMs <= 720,
				`steerDurationMs fora do range: ${p.steerDurationMs}`
			);
			assert.ok(
				p.steerDelayMs <= 0 && p.steerDelayMs >= -p.steerDurationMs * 2,
				`steerDelayMs fora do range: ${p.steerDelayMs}`
			);
		}
	});

	it('respeita sizeScale com clamp e evita posição anterior quando possível', () => {
		const pSmall = createCrabParticle({ sizeScale: 0.2, avoidY: 50 });
		assert.ok(pSmall.sizePx >= 24 && pSmall.sizePx <= 33);
		assert.ok(pSmall.yPercent >= 8 && pSmall.yPercent <= 86);

		const pBig = createCrabParticle({ sizeScale: 5, avoidY: 12 });
		assert.ok(pBig.sizePx >= 144 && pBig.sizePx <= 198);
		assert.ok(pBig.yPercent >= 8 && pBig.yPercent <= 86);
	});
});

describe('createCrabQueue', () => {
	function createFakeClock() {
		let time = 1000;
		let nextId = 1;
		const tasks = new Map<number, { at: number; fn: () => void }>();

		return {
			now: () => time,
			schedule: (fn: () => void, ms: number) => {
				const id = nextId++;
				tasks.set(id, { at: time + ms, fn });
				return id as unknown as ReturnType<typeof setTimeout>;
			},
			cancel: (timer: ReturnType<typeof setTimeout>) => {
				tasks.delete(timer as unknown as number);
			},
			advance(ms: number) {
				const target = time + ms;
				while (true) {
					let earliest: [number, { at: number; fn: () => void }] | undefined;
					for (const entry of tasks.entries()) {
						if (entry[1].at <= target && (!earliest || entry[1].at < earliest[1].at)) {
							earliest = entry;
						}
					}
					if (!earliest) break;
					tasks.delete(earliest[0]);
					time = earliest[1].at;
					earliest[1].fn();
				}
				time = target;
			},
			pendingCount: () => tasks.size
		};
	}

	it('dispara imediatamente o primeiro item e cadencia os demais', () => {
		const clock = createFakeClock();
		let spawns = 0;
		const queue = createCrabQueue({
			maxActive: 10,
			spawnIntervalMs: 200,
			onSpawn: () => {
				spawns += 1;
			},
			now: clock.now,
			schedule: clock.schedule,
			cancel: clock.cancel
		});

		queue.enqueue(3);
		assert.equal(spawns, 1);
		assert.deepEqual(queue.getStats(), { active: 1, queued: 2 });

		clock.advance(199);
		assert.equal(spawns, 1);

		clock.advance(1);
		assert.equal(spawns, 2);
		assert.deepEqual(queue.getStats(), { active: 2, queued: 1 });

		clock.advance(200);
		assert.equal(spawns, 3);
		assert.deepEqual(queue.getStats(), { active: 3, queued: 0 });
	});

	it('respeita maxActive e retoma no release', () => {
		const clock = createFakeClock();
		let spawns = 0;
		const queue = createCrabQueue({
			maxActive: 2,
			spawnIntervalMs: 100,
			onSpawn: () => {
				spawns += 1;
			},
			now: clock.now,
			schedule: clock.schedule,
			cancel: clock.cancel
		});

		queue.enqueue(4);
		assert.equal(spawns, 1);
		clock.advance(100);
		assert.equal(spawns, 2);
		assert.deepEqual(queue.getStats(), { active: 2, queued: 2 });

		clock.advance(500);
		assert.equal(spawns, 2);

		queue.release();
		assert.equal(spawns, 3);
		assert.deepEqual(queue.getStats(), { active: 2, queued: 1 });
	});

	it('limita a fila em maxQueue e limpa estado no clear', () => {
		const clock = createFakeClock();
		let spawns = 0;
		const queue = createCrabQueue({
			maxActive: 1,
			maxQueue: 3,
			spawnIntervalMs: 100,
			onSpawn: () => {
				spawns += 1;
			},
			now: clock.now,
			schedule: clock.schedule,
			cancel: clock.cancel
		});

		queue.enqueue(10);
		assert.equal(spawns, 1);
		assert.deepEqual(queue.getStats(), { active: 1, queued: 2 });

		queue.clear();
		assert.deepEqual(queue.getStats(), { active: 0, queued: 0 });
		assert.equal(clock.pendingCount(), 0);
	});
});
