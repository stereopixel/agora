import { describe, expect, test } from 'bun:test';
import type { Bundle, PublicView } from '#lib/engine/quayside.js';
import { newsBetween } from './news.js';

const bundle = (b: Partial<Bundle> = {}): Bundle => ({
	lots: [],
	tiles: [],
	money: 0,
	trades: [],
	...b
});
const view = (v: Partial<PublicView> = {}) =>
	({
		seats: 3,
		history: [],
		deals: [],
		lots: [
			{ owner: null, shop: null },
			{ owner: null, shop: null },
			{ owner: null, shop: null }
		],
		tiles: [[], [], []],
		tileTrades: [],
		...v
	}) as unknown as PublicView;
const ctx = { who: (s: number) => (s === 0 ? 'You' : `P${s}`) };

describe('Quayside news', () => {
	test('the first view, and a view with nothing new, say nothing', () => {
		expect(newsBetween(null, view(), ctx)).toEqual([]);
		expect(newsBetween(view(), view(), ctx)).toEqual([]);
	});

	test('a year’s income: who was paid what, most first, the unpaid left out', () => {
		const [n, ...rest] = newsBetween(view(), view({ history: [[20_000, 0, 50_000]] }), ctx);
		expect(rest).toEqual([]);
		expect(n.title).toBe('Year 1 income');
		expect(n.lines.map((l) => [l.who, l.parts[0].text])).toEqual([
			['P2', '50k'],
			['You', '20k']
		]);
	});

	test('a deal: what each side gave and got, in words and as changes', () => {
		const offer = {
			id: 1,
			from: 0,
			to: 1,
			give: bundle({ money: 10_000 }),
			take: bundle({ lots: [2] }),
			takers: [],
			declined: []
		};
		const [n] = newsBetween(view(), view({ deals: [{ year: 0, offer }] as never }), ctx);
		expect(n.title).toBe('You and P1 made a deal');
		expect(n.note).toBe('You gave 10,000 for lot 3.');
		expect(n.lines.map((l) => [l.who, l.parts.map((p) => p.n)])).toEqual([
			['You', [1, -10_000]],
			['P1', [-1, 10_000]]
		]);
	});

	test('deeds opened and tiles drawn are their own updates', () => {
		const lots = [
			{ owner: 1, shop: null },
			{ owner: null, shop: null },
			{ owner: 0, shop: null }
		];
		const [deeds] = newsBetween(view(), view({ lots }), ctx);
		expect(deeds.title).toBe('Deeds opened');
		expect(deeds.note).toBe('You: lot 3. P1: lot 1.');
		const [tiles] = newsBetween(view(), view({ tiles: [[{ card: 7, trade: 0 }], [], []] }), ctx);
		expect(tiles.title).toBe('Shop tiles drawn');
		expect(tiles.lines).toHaveLength(1);
	});

	test('a tile changing hands in a deal is not a draw', () => {
		const was = view({ tiles: [[{ card: 7, trade: 0 }], [], []] });
		const offer = {
			id: 1,
			from: 0,
			to: 1,
			give: bundle({ tiles: [7] }),
			take: bundle({ money: 1000 }),
			takers: [],
			declined: []
		};
		const now = view({
			tiles: [[], [{ card: 7, trade: 0 }], []],
			deals: [{ year: 0, offer }] as never
		});
		expect(newsBetween(was, now, ctx).map((n) => n.title)).toEqual(['You and P1 made a deal']);
	});
});
