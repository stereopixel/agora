import { describe, expect, test } from 'bun:test';
import { between, boxView, boxZoom, focusOf, openingView, payBox } from './camera.js';
import { framing, TOWN_PORTRAIT as town } from './town.js';

const base = { town, step: null, tutorial: null, trade: [], under: 0 };

describe("where a phone's camera looks", () => {
	test('nothing to look at leaves it alone', () => expect(focusOf(base)).toBeNull());
	test('a story comes before the tutorial, and the tutorial before the trade', () => {
		const step = ['[data-lot="4"]', '[data-mat-seat="1"]'];
		expect(focusOf({ ...base, step, tutorial: 'lot:9', trade: [2] })).toEqual(
			framing(town, [4], 1.8, 8)
		);
		expect(focusOf({ ...base, tutorial: 'lot:9', trade: [2], under: 100 })).toEqual(
			framing(town, [9], 0.7, 108)
		);
		expect(focusOf({ ...base, tutorial: 'me-panel', trade: [2], under: 100 })).toEqual(
			framing(town, [2], 0.7, 108)
		);
	});
	test('a step about no lot looks nowhere, even with a trade in hand', () =>
		expect(focusOf({ ...base, step: ['[data-mat-seat="1"]'], trade: [2] })).toBeNull());
	test('a year paying shows every lot that pays, wherever they are', () => {
		const room = { w: 390, h: 208 };
		for (const lots of [[4], [0, 84], town.lotAt.map((_, i) => i)]) {
			const box = payBox(
				town,
				lots.map((l) => `[data-lot="${l}"]`)
			)!;
			const v = boxView(town, box, room);
			for (const l of lots) {
				const o = town.lotAt[l];
				expect(o.x).toBeGreaterThanOrEqual(v.x);
				expect(o.y).toBeGreaterThanOrEqual(v.y);
				expect(o.x + 1).toBeLessThanOrEqual(v.x + v.w);
				expect(o.y + 1).toBeLessThanOrEqual(v.y + v.h);
			}
			expect(v.w / v.h).toBeCloseTo(room.w / room.h);
			expect(boxZoom(town, box, room)).toBeLessThanOrEqual(40);
		}
		expect(payBox(town, ['[data-mat-seat="1"]'])).toBeNull();
	});
	test('it glides from one view to the other', () => {
		const [a, b] = [
			{ x: 0, y: 0, w: 2, h: 2 },
			{ x: 4, y: 2, w: 4, h: 4 }
		];
		expect(between(a, b, 0)).toEqual(a);
		expect(between(a, b, 1)).toEqual(b);
		expect(between(a, b, 0.5)).toEqual({ x: 2, y: 1, w: 3, h: 3 });
	});
	test('it opens within the zoom limits', () => {
		expect(openingView({ x: 0, y: 0, w: 1, h: 1 }).scale).toBe(1);
		expect(openingView({ x: 0, y: 0, w: 9999, h: 1 }).scale).toBeLessThan(9999);
	});
});
