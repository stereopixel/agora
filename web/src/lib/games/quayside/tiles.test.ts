import { describe, expect, test } from 'bun:test';
import { tileCounts } from './tiles.js';

describe('tileCounts', () => {
	const held = [{ trade: 4 }, { trade: 2 }, { trade: 4 }, { trade: null }];

	test('one entry per trade, in trade order, hidden tiles left out', () => {
		expect(tileCounts(held, [])).toEqual([
			{ trade: 2, n: 1, planned: 0, total: 1 },
			{ trade: 4, n: 2, planned: 0, total: 2 }
		]);
	});

	test('a planned tile stays in the tray with what is left to place', () => {
		const c = tileCounts(held, [{ trade: 4 }, { trade: 2 }]);
		expect(c).toEqual([
			{ trade: 2, n: 0, planned: 1, total: 1 },
			{ trade: 4, n: 1, planned: 1, total: 2 }
		]);
	});

	test('nothing held, nothing listed', () => {
		expect(tileCounts([], [])).toEqual([]);
	});
});
