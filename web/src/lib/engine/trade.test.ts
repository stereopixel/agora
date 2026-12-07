import { describe, expect, test } from 'bun:test';
import { newDecliners } from '#lib/games/trading.svelte.js';
import { awaits, expiredOffers, shownTo, type TradeOffer } from './trade.js';

const offer = (o: Partial<TradeOffer> = {}): TradeOffer => ({
	id: 1,
	from: 0,
	to: null,
	takers: [],
	declined: [],
	...o
});

describe('offers as a seat sees them', () => {
	test('an offer to anyone waits on you until you take or decline it', () => {
		expect(awaits(offer(), 2)).toBe(true);
		expect(awaits(offer(), 0)).toBe(false);
		expect(awaits(offer({ takers: [{ seat: 2 }] }), 2)).toBe(false);
		expect(awaits(offer({ declined: [2] }), 2)).toBe(false);
		expect(awaits(offer({ declined: [1] }), 2)).toBe(true);
	});

	test('one you declined leaves your screen, and only yours', () => {
		const list = [offer({ declined: [2] }), offer({ id: 2 })];
		expect(shownTo(list, 2).map((o) => o.id)).toEqual([2]);
		expect(shownTo(list, 0).map((o) => o.id)).toEqual([1, 2]);
		expect(shownTo(list, 1).map((o) => o.id)).toEqual([1, 2]);
	});

	test('the sender hears of each new refusal of their own offers', () => {
		const before = [offer({ declined: [1] }), offer({ id: 2, from: 3 })];
		const now = [offer({ declined: [1, 2] }), offer({ id: 2, from: 3, declined: [1] })];
		expect(newDecliners(before, now, 0)).toEqual([2]);
		expect(newDecliners(now, now, 0)).toEqual([]);
	});
});

describe('expiredOffers', () => {
	test('expires only my offers after the ttl and reports the next expiry', () => {
		const seen = new Map<number, number>();
		const offers = [offer({ id: 1, from: 0 }), offer({ id: 2, from: 1 })];
		expect(expiredOffers(offers, 0, seen, 1000, 100)).toEqual({ expired: [], nextInMs: 100 });
		expect(expiredOffers(offers, 0, seen, 1060, 100).nextInMs).toBe(40);
		expect(expiredOffers(offers, 0, seen, 1100, 100).expired).toEqual([1]);
	});
	test('forgets offers that are gone', () => {
		const seen = new Map<number, number>();
		expiredOffers([offer({ id: 1 })], 0, seen, 0, 100);
		expiredOffers([], 0, seen, 50, 100);
		expect(seen.size).toBe(0);
	});
});
