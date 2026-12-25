import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CRAB_EMOJI, countCrabs, createCrabParticle } from './crab.ts';

describe('countCrabs', () => {
	it('retorna 0 para mensagens sem caranguejo', () => {
		assert.equal(countCrabs(''), 0);
		assert.equal(countCrabs('salve chat!'), 0);
		assert.equal(countCrabs('camarão e lagosta 🦞🦐'), 0);
	});

	it('conta um único caranguejo corretamente', () => {
		assert.equal(countCrabs(CRAB_EMOJI), 1);
		assert.equal(countCrabs(`manda o siri ${CRAB_EMOJI} aí`), 1);
	});

	it('conta múltiplos caranguejos em texto misto', () => {
		assert.equal(countCrabs(`${CRAB_EMOJI} bora ${CRAB_EMOJI}`), 2);
		assert.equal(countCrabs(`${CRAB_EMOJI}${CRAB_EMOJI}${CRAB_EMOJI}`), 3);
	});

	it('respeita o limite maxPerMessage', () => {
		assert.equal(countCrabs(CRAB_EMOJI.repeat(20)), 5);
		assert.equal(countCrabs(CRAB_EMOJI.repeat(10), 3), 3);
		assert.equal(countCrabs(CRAB_EMOJI.repeat(2), 0), 0);
	});
});

describe('createCrabParticle', () => {
	it('gera parâmetros dentro dos limites esperados', () => {
		const ids = new Set<string>();
		for (let i = 0; i < 100; i++) {
			const p = createCrabParticle();
			assert.ok(!ids.has(p.id), 'id deve ser único');
			ids.add(p.id);

			assert.ok(p.xPercent >= 8 && p.xPercent <= 88, `xPercent fora do range: ${p.xPercent}`);
			assert.ok(p.sizePx >= 48 && p.sizePx <= 66, `sizePx fora do range: ${p.sizePx}`);
			assert.ok(
				p.durationMs >= 3400 && p.durationMs <= 4800,
				`durationMs fora do range: ${p.durationMs}`
			);
			assert.ok(p.swayPx >= 24 && p.swayPx <= 48, `swayPx fora do range: ${p.swayPx}`);
			assert.ok(
				p.swayDurationMs >= 1100 && p.swayDurationMs <= 1900,
				`swayDurationMs fora do range: ${p.swayDurationMs}`
			);
			assert.ok(
				p.swayDelayMs <= 0 && p.swayDelayMs >= -p.swayDurationMs * 2,
				`swayDelayMs fora do range: ${p.swayDelayMs}`
			);
			assert.ok(p.tiltDeg >= 10 && p.tiltDeg <= 18, `tiltDeg fora do range: ${p.tiltDeg}`);
		}
	});

	it('respeita baseX e sizeScale com clamp', () => {
		const pLeft = createCrabParticle({ baseX: 2, sizeScale: 0.2 });
		assert.ok(pLeft.xPercent >= 8 && pLeft.xPercent <= 88);
		assert.ok(pLeft.sizePx >= 24 && pLeft.sizePx <= 33);

		const pRight = createCrabParticle({ baseX: 99, sizeScale: 5 });
		assert.ok(pRight.xPercent >= 8 && pRight.xPercent <= 88);
		assert.ok(pRight.sizePx >= 144 && pRight.sizePx <= 198);

		const pCluster = createCrabParticle({ baseX: 50, sizeScale: 1.5 });
		assert.ok(pCluster.xPercent >= 44 && pCluster.xPercent <= 56);
		assert.ok(pCluster.sizePx >= 72 && pCluster.sizePx <= 99);
	});
});
