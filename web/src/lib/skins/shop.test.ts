import { describe, expect, test } from 'bun:test';
import { SKINS } from '#lib/skins/catalog.js';
import { forcePaidRules } from '#lib/skins/resolve.js';
import {
	clock,
	featured,
	packSaving,
	rarity,
	shopItems,
	skinTag,
	today,
	untilRefresh,
	utcDay
} from './shop.js';

const COINS = {
	'marchwall-steampunk': 900,
	'marchwall-lowpoly': 400
};

describe('shop', () => {
	test('lists only what the store prices, with a rarity from the price', () => {
		const items = shopItems(COINS);
		expect(items.map((i) => i.id).sort()).toEqual(Object.keys(COINS).sort());
		const steam = items.find((i) => i.id === 'marchwall-steampunk')!;
		expect(steam).toMatchObject({ kind: 'skin', rarity: 'legendary', coins: 900 });
		expect([200, 300, 400, 900].map(rarity)).toEqual(['common', 'rare', 'epic', 'legendary']);
	});

	test('features the dearest first', () => {
		const f = featured(shopItems(COINS));
		expect(f.map((i) => i.id)).toEqual(['marchwall-steampunk', 'marchwall-lowpoly']);
	});

	test('today is deterministic for a given UTC day', () => {
		const items = shopItems(COINS);
		const noon = Date.UTC(2026, 11, 15, 12);
		const a = today(items, utcDay(noon), 2);
		expect(today(items, utcDay(Date.UTC(2026, 11, 15, 23, 59)), 2)).toEqual(a);
		expect(a).toHaveLength(2);
		expect(a.every((i) => i.kind === 'skin')).toBe(true);
	});

	test('counts down to the next UTC midnight', () => {
		expect(untilRefresh(Date.UTC(2026, 11, 15, 23, 0))).toBe(3_600_000);
		expect(clock(52_330_000)).toBe('14:32:10');
	});

	test('a pack saves what its skins cost apart, less its price', () => {
		const mockPack = {
			id: 'marchwall-pack-all',
			game: 'marchwall' as const,
			name: 'All styles',
			blurb: '',
			skins: ['marchwall-lowpoly', 'marchwall-steampunk']
		};
		expect(packSaving(mockPack, { ...COINS, 'marchwall-pack-all': 1000 })).toBe(300);
	});
});

describe('skinTag', () => {
	const paid = SKINS.find((s) => !s.free)!;
	const prices = { [paid.id]: 400 };

	test('while every skin is open, a paid skin reads Free', () => {
		expect(skinTag(paid, [], prices)).toBe('free');
	});

	test('with the paid rules: its price, then Owned once held', () => {
		forcePaidRules(true);
		try {
			expect(skinTag(paid, [], prices)).toBe(400);
			expect(skinTag(paid, [paid.id], prices)).toBe('owned');
			expect(skinTag(paid, [], {})).toBeNull();
		} finally {
			forcePaidRules(null);
		}
	});
});
