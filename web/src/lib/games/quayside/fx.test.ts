import { describe, expect, test } from 'bun:test';
import { fxForBeat, fxForDiff, lotAt, seatAt, type FxView } from './fx.js';

function emptyView(n = 6): FxView {
	return {
		year: 0,
		lots: Array.from({ length: n }, () => ({ owner: null, shop: null })),
		businesses: [],
		deals: []
	};
}

describe('quayside fx', () => {
	test('is silent on initial view or rewind', () => {
		const v = emptyView();
		expect(fxForDiff(null, v)).toEqual([]);
		expect(fxForDiff({ ...v, year: 2 }, { ...v, year: 1 })).toEqual([]);
	});

	test('plays settle on newly built shops and burst when a business completes', () => {
		const was = emptyView();
		was.lots[0] = { owner: 0, shop: 0 };
		was.lots[1] = { owner: 0, shop: 0 };
		was.lots[2] = { owner: 0, shop: null };
		was.businesses = [{ owner: 0, trade: 0, lots: [0, 1], income: 20_000 }];

		const now = emptyView();
		now.lots[0] = { owner: 0, shop: 0 };
		now.lots[1] = { owner: 0, shop: 0 };
		now.lots[2] = { owner: 0, shop: 0 };
		// Trade 0 (Chandler) completes at 3 shops
		now.businesses = [{ owner: 0, trade: 0, lots: [0, 1, 2], income: 60_000 }];

		const calls = fxForDiff(was, now);
		expect(calls.find((c) => c.id === 'settle' && c.at === lotAt(2))).toBeDefined();
		expect(calls.find((c) => c.id === 'burst' && c.at === lotAt(0))).toBeDefined();
	});

	test('plays landing on newly claimed deeds', () => {
		const was = emptyView();
		const now = emptyView();
		now.lots[3] = { owner: 1, shop: null };
		const calls = fxForDiff(was, now);
		expect(calls).toEqual([{ id: 'landing', at: lotAt(3), seat: 1, delay: 0 }]);
	});

	test('plays map-anchored spark/burst and seat beam during business and singles beats', () => {
		const biz = fxForBeat({
			kind: 'business',
			year: 1,
			owner: 0,
			trade: 0,
			lots: [0, 1, 2],
			income: 60_000,
			full: 3,
			final: false
		});
		expect(biz.map((c) => [c.id, c.at])).toEqual([
			['burst', lotAt(0)],
			['beam', seatAt(0)]
		]);

		const wave = fxForBeat({
			kind: 'singles',
			year: 1,
			owner: 2,
			items: [
				{ lot: 4, income: 10_000 },
				{ lot: 5, income: 10_000 }
			],
			total: 20_000,
			final: false
		});
		expect(wave.map((c) => [c.id, c.at])).toEqual([
			['spark', lotAt(4)],
			['spark', lotAt(5)],
			['beam', seatAt(2)]
		]);
	});
});
