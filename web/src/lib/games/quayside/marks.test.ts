import { describe, expect, test } from 'bun:test';
import type { LotState } from '#lib/engine/quayside.js';
import { lotAct, type Can } from './marks.js';

const lots: LotState[] = Array.from({ length: 8 }, (_, i) => ({
	owner: i < 3 ? 0 : i < 6 ? 1 : null,
	shop: null
}));
const can = (o: Partial<Can>): Can => ({
	phase: 'keeping',
	me: 0,
	lots,
	busy: false,
	keeping: { can: false, lots: [] },
	building: { can: false, empty: [], planned: new Set(), tradePick: null, targets: [] },
	offer: null,
	...o
});
const all = (c: Can) => lots.map((_, i) => lotAct(i, c));

describe('lotAct', () => {
	test('keeping: only the dealt deeds’ lots, all marked', () => {
		expect(all(can({ keeping: { can: true, lots: [6, 7] } }))).toEqual([
			null,
			null,
			null,
			null,
			null,
			null,
			'mark',
			'mark'
		]);
		expect(all(can({ keeping: { can: false, lots: [6, 7] } })).every((a) => a === null)).toBe(true);
	});

	test('building: every empty lot of yours is marked before a tile is picked, then only where it fits', () => {
		const building = {
			can: true,
			empty: [0, 1, 2],
			planned: new Set<number>(),
			tradePick: null,
			targets: []
		};
		expect(all(can({ phase: 'building', building })).slice(0, 3)).toEqual(['mark', 'mark', 'mark']);
		const picked = { ...building, tradePick: 4, targets: [1] };
		expect(all(can({ phase: 'building', building: picked })).slice(0, 3)).toEqual([
			'tap',
			'mark',
			'tap'
		]);
		const planned = { ...building, planned: new Set([2]) };
		expect(lotAct(2, can({ phase: 'building', building: planned }))).toBe('tap');
	});

	test('trading: owned lots are a shortcut; while making an offer, the side you list is marked', () => {
		expect(all(can({ phase: 'trading' }))).toEqual([
			'tap',
			'tap',
			'tap',
			'tap',
			'tap',
			'tap',
			null,
			null
		]);
		const give = { side: 'give' as const, to: null, give: [1], take: [] };
		expect(all(can({ phase: 'trading', offer: give })).slice(0, 6)).toEqual([
			'mark',
			'tap',
			'mark',
			'tap',
			'tap',
			'tap'
		]);
		const take = { side: 'take' as const, to: 1, give: [], take: [4] };
		expect(all(can({ phase: 'trading', offer: take })).slice(0, 6)).toEqual([
			'tap',
			'tap',
			'tap',
			'mark',
			'tap',
			'mark'
		]);
	});

	test('nothing while a move is on its way', () => {
		expect(
			all(can({ busy: true, keeping: { can: true, lots: [6] } })).every((a) => a === null)
		).toBe(true);
	});
});
