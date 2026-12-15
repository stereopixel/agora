import { describe, expect, test } from 'bun:test';
import { PACKS, SKINS } from '#lib/skins/catalog.js';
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
	'hearts-back-ember': 200,
	'hearts-table-felt': 300,
	'hearts-pack-club': 400,
	'marchwall-steampunk': 900,
	'marchwall-lowpoly': 400,
	'quayside-rim-copper': 200,
	'quayside-board-winter': 300,
	'emberholm-edge-gilt': 200
};

describe('shop', () => {
	test('lists only what the store prices, with a rarity from the price', () => {
		const items = shopItems(COINS);
		expect(items.map((i) => i.id).sort()).toEqual(Object.keys(COINS).sort());
		const steam = items.find((i) => i.id === 'marchwall-steampunk')!;
		expect(steam).toMatchObject({ kind: 'skin', rarity: 'legendary', coins: 900 });
		expect(items.find((i) => i.id === 'hearts-pack-club')).toMatchObject({
			kind: 'pack',
			what: 'Pack'
		});
		expect([200, 300, 400, 900].map(rarity)).toEqual(['common', 'rare', 'epic', 'legendary']);
	});

	test('features the dearest, one per game first', () => {
		const f = featured(shopItems(COINS));
		expect(f.map((i) => i.id)).toEqual([
			'marchwall-steampunk',
			'hearts-pack-club',
			'quayside-board-winter'
		]);
	});

	test('today is the same all day and changes the next', () => {
		const items = shopItems(COINS);
		const noon = Date.UTC(2026, 11, 15, 12);
		const a = today(items, utcDay(noon), 3);
		expect(today(items, utcDay(Date.UTC(2026, 11, 15, 23, 59)), 3)).toEqual(a);
		expect(a).toHaveLength(3);
		expect(a.every((i) => i.kind === 'skin')).toBe(true);
		const days = Array.from({ length: 5 }, (_, d) =>
			today(items, utcDay(noon + d * 86_400_000), 3)
				.map((i) => i.id)
				.join()
		);
		expect(new Set(days).size).toBeGreaterThan(1);
	});

	test('counts down to the next UTC midnight', () => {
		expect(untilRefresh(Date.UTC(2026, 11, 15, 23, 0))).toBe(3_600_000);
		expect(clock(52_330_000)).toBe('14:32:10');
	});

	test('a pack saves what its skins cost apart, less its price', () => {
		const club = PACKS.find((p) => p.id === 'hearts-pack-club')!;
		const apart = club.skins.reduce((n, id) => n + ((COINS as Record<string, number>)[id] ?? 0), 0);
		expect(packSaving(club, COINS)).toBe(Math.max(0, apart - 400));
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
