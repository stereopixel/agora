import { describe, expect, test } from 'bun:test';
import { businessIncome, deedCounts, pickTiles, tilesDrawn } from './quayside.js';
import { openTo } from './trade.js';

// The reference panel shows these tables; they must match the engine's (`rules.rs`).
describe('quayside reference tables', () => {
	test('R3.1 deeds dealt / kept, per year', () => {
		const row = (p: number) => [0, 1, 2, 3, 4, 5].map((y) => deedCounts(p, y).join('/'));
		expect(row(3)).toEqual(['7/5', '6/4', '6/4', '6/4', '6/4', '6/4']);
		expect(row(4)).toEqual(['6/4', '5/3', '5/3', '5/3', '5/3', '5/3']);
		expect(row(5)).toEqual(['5/3', '5/3', '5/3', '4/2', '4/2', '4/2']);
	});
	test('R4.2 tiles drawn', () => {
		expect([0, 1, 5].map((y) => tilesDrawn(4, y))).toEqual([6, 3, 3]);
		expect([0, 3].map((y) => tilesDrawn(5, y))).toEqual([5, 2]);
	});
	test('R7.2 income', () => {
		expect([1, 2, 3, 4, 5].map((n) => businessIncome(n, 6))).toEqual([
			10_000, 20_000, 40_000, 60_000, 80_000
		]);
		expect([3, 4, 5, 6].map((n) => businessIncome(n, n))).toEqual([
			50_000, 80_000, 110_000, 140_000
		]);
	});
});

describe('offers to anyone', () => {
	const hand = [
		{ card: 90, trade: 3 },
		{ card: 91, trade: 3 },
		{ card: 92, trade: 7 }
	];
	test('pickTiles finds one tile per trade asked, each once', () => {
		expect(pickTiles(hand, [3, 7])).toEqual([90, 92]);
		expect(pickTiles(hand, [3, 3])).toEqual([90, 91]);
		expect(pickTiles(hand, [3, 3, 3])).toBeNull();
		expect(pickTiles(hand, [])).toEqual([]);
	});
	test('openTo: anyone but the sender, or the one named', () => {
		const o = {
			id: 1,
			from: 0,
			to: null,
			give: { lots: [], tiles: [], money: 0, trades: [] },
			take: { lots: [], tiles: [], money: 5, trades: [] },
			takers: [],
			declined: []
		};
		expect([0, 1, 2].map((s) => openTo(o, s))).toEqual([false, true, true]);
		expect([0, 1, 2].map((s) => openTo({ ...o, to: 2 }, s))).toEqual([false, false, true]);
	});
});
