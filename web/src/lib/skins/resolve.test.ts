import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import {
	ITEMS,
	PACKS,
	SKINS,
	SLOTS,
	SLOT_VARS,
	defaultSkin,
	itemsFor,
	skinStyle
} from './catalog.js';
import { forcePaidRules, resolveLooks } from './resolve.js';
import { themeById } from '#lib/design/themes.js';

const ids = (r: ReturnType<typeof resolveLooks>, slot: string) => r.shown.map((s) => s[slot]!.id);

describe('the catalog', () => {
	test('every game has a style slot with a free painted storybook default', () => {
		for (const [game, slots] of Object.entries(SLOTS)) {
			expect(slots.length).toBeGreaterThanOrEqual(1);
			for (const sl of slots) {
				const skins = SKINS.filter((s) => s.game === game && s.slot === sl.id);
				expect(skins[0]!.free).toBe(true);
				expect(skins[0]!.vars).toEqual({});
				expect(skins[0]!.theme).toBeUndefined();
				expect(skins.length).toBeGreaterThanOrEqual(1);
			}
		}
	});

	test('art and themes are separate skins; themes are known ones', () => {
		for (const s of SKINS) {
			if (s.slot === 'style') expect(s.art, s.id).toBeTruthy();
			else expect(s.art, s.id).toBeUndefined();
			if (s.slot === 'style') expect(s.theme, s.id).toBeUndefined();
			if (s.theme) expect(themeById(s.theme)?.id, s.id).toBe(s.theme);
			if (s.item) expect(SKINS.find((x) => x.id === s.item)?.game, s.id).toBe(s.game);
		}
	});

	test('ids are unique, item-shaped, and skins only set what their slot allows', () => {
		const all = [...SKINS.map((s) => s.id), ...PACKS.map((p) => p.id)];
		expect(new Set(all).size).toBe(all.length);
		for (const id of all) expect(id).toMatch(/^[a-z0-9][a-z0-9-]{0,63}$/);
		for (const s of SKINS) {
			for (const k of Object.keys(s.vars)) expect(SLOT_VARS[s.game][s.slot]).toContain(k);
		}
	});

	test('packs hold paid skins of their own game, and ITEMS lists paid skins and packs', () => {
		for (const p of PACKS) {
			for (const id of p.skins) {
				const s = SKINS.find((x) => x.id === id);
				expect(s?.game).toBe(p.game);
				expect(s?.free).toBe(false);
			}
		}
		expect(ITEMS).toContain('marchwall-lowpoly');
		expect(ITEMS).toContain('marchwall-steampunk');
		expect(ITEMS).not.toContain('marchwall-storybook');
	});

	test('the server prices in coins exactly what the catalog sells', async () => {
		const list = (await Bun.file(
			new URL('../../../../server/store-prices.json', import.meta.url)
		).json()) as { coins: Record<string, number> };
		expect(Object.keys(list.coins).sort()).toEqual([...ITEMS].sort());
	});

	test('nothing outside the slot leaks into the inline style', () => {
		const lowpoly = SKINS.find((s) => s.id === 'marchwall-lowpoly')!;
		const sneaky = { ...lowpoly, vars: { '--seat-0': '#000000' } };
		expect(skinStyle(sneaky)).not.toContain('--seat-0');
	});
});

describe('before launch', () => {
	test('every skin shows for anyone, paid or not', () => {
		const r = resolveLooks('marchwall', 2, [['marchwall-lowpoly'], []], [null, null]);
		expect(ids(r, 'style')).toEqual(['marchwall-lowpoly', 'marchwall-lowpoly']);
	});
});

describe('resolving looks', () => {
	beforeAll(() => forcePaidRules(true));
	afterAll(() => forcePaidRules(null));

	test('free skins show for anyone', () => {
		const r = resolveLooks('quayside', 4, [['quayside-storybook'], [], [], []], []);
		expect(ids(r, 'style')).toEqual(Array(4).fill('quayside-storybook'));
		expect(r.room).toBe('');
		expect(r.seats[0]).toBe('');
	});

	test('a paid skin without a badge falls back to the default (a forced skin)', () => {
		const r = resolveLooks('marchwall', 2, [['marchwall-lowpoly'], []], [null, null]);
		expect(ids(r, 'style')).toEqual(['marchwall-storybook', 'marchwall-storybook']);
		// A badge for something else doesn't help.
		const r2 = resolveLooks(
			'marchwall',
			2,
			[['marchwall-lowpoly'], []],
			[{ items: ['marchwall-steampunk'] }, null]
		);
		expect(ids(r2, 'style')).toEqual(['marchwall-storybook', 'marchwall-storybook']);
	});

	test('a paid skin shows when owned by seat 0', () => {
		const r = resolveLooks(
			'marchwall',
			2,
			[['marchwall-steampunk'], []],
			[{ items: ['marchwall-steampunk'] }, null]
		);
		expect(ids(r, 'style')).toEqual(['marchwall-steampunk', 'marchwall-steampunk']);
	});

	test('wrong game or unknown ids fall back to the default', () => {
		const r = resolveLooks(
			'quayside',
			1,
			[['marchwall-lowpoly', 'quayside-unknown', 'quayside-storybook']],
			[{ items: ['marchwall-lowpoly'] }]
		);
		expect(ids(r, 'style')).toEqual([defaultSkin('quayside', 'style').id]);
	});

	test("room slots are seat 0's, whatever the others ask for", () => {
		const r = resolveLooks(
			'marchwall',
			3,
			[['marchwall-storybook'], ['marchwall-lowpoly'], ['marchwall-steampunk']],
			[null, { items: ['marchwall-lowpoly'] }, { items: ['marchwall-steampunk'] }]
		);
		expect(ids(r, 'style')).toEqual(Array(3).fill('marchwall-storybook'));
		// Seat 0's paid style needs seat 0's badge, not another seat's.
		const r2 = resolveLooks(
			'marchwall',
			2,
			[['marchwall-lowpoly'], []],
			[null, { items: ['marchwall-lowpoly'] }]
		);
		expect(ids(r2, 'style')).toEqual(Array(2).fill('marchwall-storybook'));
	});

	test("a viewer may see the room in a skin of its own; the table's stays everyone's", () => {
		const table = [['marchwall-storybook'], []];
		const own = { ids: ['marchwall-lowpoly'], items: ['marchwall-lowpoly'] };
		const r = resolveLooks('marchwall', 2, table, [], own);
		expect(r.seen.style!.id).toBe('marchwall-lowpoly');
		expect(ids(r, 'style')).toEqual(Array(2).fill('marchwall-storybook'));
		// Not owned, or no choice: the table's.
		expect(resolveLooks('marchwall', 2, table, [], { ...own, items: [] }).seen.style!.id).toBe(
			'marchwall-storybook'
		);
		expect(resolveLooks('marchwall', 2, table, [], { ids: [], items: [] }).seen.style!.id).toBe(
			'marchwall-storybook'
		);
		// The table in a paid style the viewer doesn't own: everyone, viewer included, sees it.
		const paid = resolveLooks(
			'marchwall',
			2,
			[['marchwall-lowpoly'], []],
			[{ items: ['marchwall-lowpoly'] }]
		);
		expect(paid.seen.style!.id).toBe('marchwall-lowpoly');
	});

	test('one purchase brings tiles and theme, and either shows without the other', () => {
		const owner = [{ items: ['marchwall-steampunk'] }, null];
		const show = (look: string[]) => {
			const r = resolveLooks('marchwall', 2, [look, []], owner);
			return [r.seen.style!.id, r.seen.theme!.id];
		};
		const [tiles, theme] = ['marchwall-steampunk', 'marchwall-steampunk-theme'];
		const free = ['marchwall-storybook', 'marchwall-storybook-theme'];
		expect(show([tiles, theme])).toEqual([tiles, theme]);
		expect(show([tiles])).toEqual([tiles, free[1]]);
		expect(show([theme])).toEqual([free[0], theme]);
		// the other item's theme is not part of it
		expect(show([tiles, 'marchwall-lowpoly-theme'])).toEqual([tiles, free[1]]);
	});

	test('a badge asks for the items behind a look, once each', () => {
		expect(itemsFor(['marchwall-steampunk', 'marchwall-steampunk-theme'])).toEqual([
			'marchwall-steampunk'
		]);
		expect(itemsFor(['marchwall-storybook', 'marchwall-lowpoly-theme'])).toEqual([
			'marchwall-storybook',
			'marchwall-lowpoly'
		]);
	});
});
