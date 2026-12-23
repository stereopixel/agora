import { describe, expect, test } from 'bun:test';
import type { Offer } from '#lib/engine/emberholm.js';
import { tradeLit } from './lit.js';

const closed = { open: false, bank: false, give: [], partner: null, bankGive: null, ratios: [] };
const offer = (over: Partial<Offer>) =>
	({ id: 7, from: 1, to: 0, gives: [1, 0], want: [0, 2], ...over }) as Offer;
const lit = (
	o: Offer | null,
	trade = closed as Parameters<typeof tradeLit>[0]['trade'],
	ids = [0]
) => [...tradeLit({ trade, offer: o, waitingOn: new Set(ids), me: 0 })];

describe('what a trade takes from your hand', () => {
	test('nothing without a trade', () => expect(lit(null)).toEqual([]));
	test('an offer to you takes what it wants, in its maker’s colour', () =>
		expect(lit(offer({}))).toEqual([[1, { seat: 1, text: 'Give 2' }]]));
	test('your own offer takes what you give', () =>
		expect(lit(offer({ from: 0, to: 2 }))).toEqual([[0, { seat: 2, text: 'Give 1' }]]));
	test('an offer to anyone counts only while it waits on you', () => {
		expect(lit(offer({ to: null }))).toEqual([]);
		expect(lit(offer({ to: null }), closed, [7])).toHaveLength(1);
	});
	test('the trade being made comes first, and the bank takes its rate', () => {
		expect(lit(offer({}), { ...closed, open: true, give: [0, 0, 3] })).toEqual([
			[2, { seat: 0, text: 'Give 3' }]
		]);
		expect(lit(null, { ...closed, open: true, bank: true, bankGive: 1, ratios: [4, 3] })).toEqual([
			[1, { seat: 0, text: 'Give 3' }]
		]);
	});
});
