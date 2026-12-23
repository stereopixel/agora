import { describe, expect, test } from 'bun:test';
import { CLIMB, countUp } from './cue.js';

const C = { tick: 'g.tick', per: 20_000, till: { id: 'g.till', from: 100_000 } };

describe('countUp', () => {
	test('one tick per step of the amount, at least one, capped', () => {
		expect(countUp(5_000, C).length).toBe(1);
		expect(countUp(80_000, C).length).toBe(4);
		expect(countUp(10_000_000, C).filter((t) => t.cue.id === 'g.tick').length).toBe(CLIMB.length);
	});

	test('each tick is the next step up, exactly in tune, and never thinned by the player', () => {
		const ticks = countUp(80_000, C);
		expect(ticks.map((t) => t.cue.rate)).toEqual(CLIMB.slice(0, 4).map((s) => 2 ** (s / 12)));
		for (const t of ticks) expect(t.cue.gap).toBe(0);
	});

	test('a bigger sum climbs higher and lasts longer', () => {
		const small = countUp(40_000, C);
		const big = countUp(200_000, C);
		const top = (ts: typeof small) =>
			Math.max(...ts.filter((t) => t.cue.id === 'g.tick').map((t) => t.cue.rate ?? 1));
		expect(top(big)).toBeGreaterThan(top(small));
		expect(big.at(-1)!.at).toBeGreaterThan(small.at(-1)!.at);
	});

	test('the shown amount rolls up to the sum, and the till rings only on a big one', () => {
		const ticks = countUp(80_000, C);
		expect(ticks.map((t) => t.value)).toEqual([20_000, 40_000, 60_000, 80_000]);
		expect(ticks.some((t) => t.cue.id === 'g.till')).toBe(false);
		expect(countUp(120_000, C).at(-1)!.cue.id).toBe('g.till');
	});

	test('delays match the times, and the voice is kept', () => {
		for (const t of countUp(200_000, C, { gain: 0.5, pan: -0.3 })) {
			expect(t.cue.delay).toBeCloseTo(t.at / 1000, 2);
			expect(t.cue.gain).toBe(0.5);
			expect(t.cue.pan).toBe(-0.3);
		}
	});
});
