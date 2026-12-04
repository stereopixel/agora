import { describe, expect, test } from 'bun:test';
import type { Offer } from '#lib/engine/quayside.js';
import { beats, COIN_LEAD, dealFlights, incomeFlights } from './beats.svelte.js';

const view = (history: number[][]) => ({
	seats: 3,
	history,
	businesses: [
		{ owner: 0, trade: 3, lots: [1, 2, 3], income: 40000 },
		{ owner: 0, trade: 0, lots: [9, 10], income: 20000 },
		{ owner: 1, trade: 5, lots: [20], income: 10000 }
	]
});

describe('quayside beats', () => {
	test('the first view sets where new starts', () => {
		expect(beats(null, view([[1, 2, 3]]))).toEqual([]);
	});

	test('a year paid: one payout, with each seat’s biggest business', () => {
		const out = beats(
			view([[1, 2, 3]]),
			view([
				[1, 2, 3],
				[70000, 10000, 0]
			])
		);
		expect(out).toHaveLength(1);
		expect(out[0].year).toBe(1);
		expect(out[0].paid).toEqual([70000, 10000, 0]);
		// seat 0: its best paying business; seat 1: a single shop isn't named; seat 2: none
		expect(out[0].best[0]).toMatch(/ 3\/4$/);
		expect(out[0].best.slice(1)).toEqual([null, null]);
	});

	test('nothing new, or the game went back: no beat', () => {
		const h = [[1, 2, 3]];
		expect(beats(view(h), view(h))).toEqual([]);
		expect(beats(view([...h, ...h]), view(h))).toEqual([]);
	});
});

describe('quayside flights', () => {
	const biz = (owner: number, income: number, lot: number) => ({
		owner,
		trade: 0,
		lots: [lot],
		income
	});

	test('income: a coin from each paying business to its owner, biggest first, at most three', () => {
		const out = incomeFlights(
			[10, 0, 5],
			[
				biz(0, 1, 1),
				biz(0, 9, 2),
				biz(0, 5, 3),
				biz(0, 3, 4),
				biz(0, 2, 5),
				biz(1, 8, 6),
				biz(2, 4, 7)
			]
		);
		expect(out.filter((f) => f.to === 0).map((f) => 'lot' in f.from && f.from.lot)).toEqual([
			2, 3, 4
		]);
		// a seat paid nothing sends nothing
		expect(out.some((f) => f.to === 1)).toBe(false);
		expect(out.every((f) => f.kind === 'coin' && f.delay >= COIN_LEAD)).toBe(true);
	});

	const bundle = (o: Partial<Offer['give']> = {}) => ({
		lots: [],
		tiles: [],
		money: 0,
		trades: [],
		...o
	});
	const deal = (o: Partial<Offer>) =>
		({
			id: 1,
			from: 0,
			to: 2,
			give: bundle(),
			take: bundle(),
			takers: [],
			declined: [],
			...o
		}) as Offer;

	test('a deal moves each side toward the other, and says nothing about amounts', () => {
		const out = dealFlights(
			deal({ give: bundle({ money: 5, lots: [8] }), take: bundle({ tiles: [1, 2, 3] }) })
		);
		expect(out.map((f) => [f.kind, f.to])).toEqual([
			['coin', 2],
			['lot', 2],
			['tile', 0],
			['tile', 0] // at most two tiles fly
		]);
		expect(out.find((f) => f.kind === 'lot')?.from).toEqual({ lot: 8 });
		expect(out.find((f) => f.kind === 'coin')?.from).toEqual({ seat: 0 });
	});

	test('an offer with no taker flies nothing, and an empty deal flies nothing', () => {
		expect(dealFlights(deal({ to: null, give: bundle({ money: 1 }) }))).toEqual([]);
		expect(dealFlights(deal({}))).toEqual([]);
	});
});
