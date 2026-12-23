import { describe, expect, test } from 'bun:test';
import views from '#lib/design/colossi-views.json';
import type { Action } from '#lib/engine/colossi.js';
import { marksFor, waysFor } from './marks.js';

const all = views as unknown as Record<string, { legal: Action[] }>;

describe('marks', () => {
	const { legal } = all.ways;
	const card = legal.find((a) => a.type === 'build')!.card;
	test('first the hand, then what the picked card can do', () => {
		expect(marksFor(legal, null)).toMatchObject({ hand: true, sides: false });
		expect(marksFor(legal, null).deeds.size).toBe(0);
		const m = marksFor(legal, card);
		expect(m.hand).toBe(false);
		expect(m.deeds.has('build') && m.deeds.has('sell')).toBe(true);
	});
	test('a card can always be sold, and each way to pay is there once', () => {
		for (const c of new Set(legal.flatMap((a) => ('card' in a ? [a.card] : [])))) {
			expect(waysFor(legal, c, 'sell')).toHaveLength(1);
			const ways = waysFor(legal, c, 'build').map((w) => JSON.stringify(w));
			expect(new Set(ways).size).toBe(ways.length);
		}
	});
	test('nothing is marked when it is not your move', () => {
		expect(marksFor([], null)).toMatchObject({ hand: false, sides: false });
	});
	test('the sides, when you choose one', () =>
		expect(marksFor(all.sides.legal, null).sides).toBe(true));
});
