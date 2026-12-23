import { describe, expect, test } from 'bun:test';
import { focusOf, openingView } from './camera.js';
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
	test('it opens within the zoom limits', () => {
		expect(openingView({ x: 0, y: 0, w: 1, h: 1 }).scale).toBe(1);
		expect(openingView({ x: 0, y: 0, w: 9999, h: 1 }).scale).toBeLessThan(9999);
	});
});
