import { describe, expect, test } from 'bun:test';
import type { Offer } from '#lib/engine/quayside.js';
import {
	beats,
	beatFlights,
	COIN_LEAD,
	dealFlights,
	type BusinessBeat,
	type SinglesBeat
} from './beats.svelte.js';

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

	test('a year paid: one beat per multi-lot business (biggest first) and a wave for single shops', () => {
		const out = beats(
			view([[1, 2, 3]]),
			view([
				[1, 2, 3],
				[60000, 10000, 0]
			])
		);
		expect(out).toHaveLength(3);
		expect(out[0]).toMatchObject({
			kind: 'business',
			year: 1,
			owner: 0,
			trade: 3,
			lots: [1, 2, 3],
			income: 40000
		});
		expect(out[1]).toMatchObject({
			kind: 'business',
			year: 1,
			owner: 0,
			trade: 0,
			lots: [9, 10],
			income: 20000
		});
		expect(out[2]).toMatchObject({
			kind: 'singles',
			year: 1,
			owner: 1,
			items: [{ lot: 20, income: 10000 }],
			total: 10000
		});
	});

	test('nothing new, or the game went back: no beat', () => {
		const h = [[1, 2, 3]];
		expect(beats(view(h), view(h))).toEqual([]);
		expect(beats(view([...h, ...h]), view(h))).toEqual([]);
	});
});

describe('quayside flights', () => {
	test('a business beat flies a coin from its anchor lot to its owner', () => {
		const beat: BusinessBeat = {
			kind: 'business',
			year: 1,
			owner: 2,
			trade: 3,
			lots: [4, 5],
			income: 20000,
			full: 4,
			final: false
		};
		expect(beatFlights(beat)).toEqual([
			{ kind: 'coin', from: { lot: 4 }, to: 2, color: 2, delay: COIN_LEAD }
		]);
	});

	test('a singles wave flies at most three coins from its shops to its owner', () => {
		const beat: SinglesBeat = {
			kind: 'singles',
			year: 2,
			owner: 0,
			items: [
				{ lot: 1, income: 10000 },
				{ lot: 2, income: 10000 },
				{ lot: 3, income: 10000 },
				{ lot: 4, income: 10000 }
			],
			total: 40000,
			final: false
		};
		const out = beatFlights(beat);
		expect(out).toHaveLength(3);
		expect(out.map((f) => 'lot' in f.from && f.from.lot)).toEqual([1, 2, 3]);
		expect(out.every((f) => f.kind === 'coin' && f.to === 0 && f.delay >= COIN_LEAD)).toBe(true);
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
