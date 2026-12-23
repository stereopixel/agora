import { existsSync } from 'node:fs';
import { describe, expect, test } from 'bun:test';
import { SKINS, skinById } from '#lib/skins/catalog.js';
import { forcePaidRules } from '#lib/skins/resolve.js';
import { featured, lookPicture, packSaving, shopItems, shopPicture, skinTag } from './shop.js';

const COINS = {
	'marchwall-steampunk': 900,
	'marchwall-lowpoly': 400
};

describe('shop', () => {
	test('lists only what the store prices, with what each is like', () => {
		const items = shopItems(COINS);
		expect(items.map((i) => i.id).sort()).toEqual(Object.keys(COINS).sort());
		const steam = items.find((i) => i.id === 'marchwall-steampunk')!;
		expect(steam).toMatchObject({ kind: 'skin', coins: 900 });
		// a look with no words for it would sit on the counter unexplained
		expect(items.every((i) => i.blurb)).toBe(true);
	});

	test('features the dearest first', () => {
		const f = featured(shopItems(COINS));
		expect(f.map((i) => i.id)).toEqual(['marchwall-steampunk', 'marchwall-lowpoly']);
	});

	test('every look with pictures has them all, on disk', () => {
		for (const i of shopItems(COINS))
			for (const worn of ['both', 'tiles', 'theme'] as const)
				for (const night of [false, true]) {
					const src = shopPicture(i, worn, night)!;
					expect(existsSync(new URL(`../../../static${src}`, import.meta.url))).toBe(true);
				}
	});

	test('a chosen look finds its picture, and an unphotographed mix has none', () => {
		const of = (...ids: string[]) => ids.map((id) => skinById(`marchwall-${id}`)!);
		const pic = (...ids: string[]) => lookPicture('marchwall', of(...ids), false);
		expect(pic('storybook', 'storybook-theme')).toBe('/shop/marchwall-storybook-both-light.webp');
		expect(pic('lowpoly', 'lowpoly-theme')).toBe('/shop/marchwall-lowpoly-both-light.webp');
		expect(pic('lowpoly', 'storybook-theme')).toBe('/shop/marchwall-lowpoly-tiles-light.webp');
		expect(pic('storybook', 'steampunk-theme')).toBe('/shop/marchwall-steampunk-theme-light.webp');
		expect(pic('lowpoly', 'steampunk-theme')).toBeNull();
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
