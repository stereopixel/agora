import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { ITEMS, PACKS, SKINS, SLOTS, SLOT_VARS, defaultSkin, skinStyle } from './catalog.js';
import { forcePaidRules, resolveLooks } from './resolve.js';
import { themeById } from '#lib/design/themes.js';

const ids = (r: ReturnType<typeof resolveLooks>, slot: string) => r.shown.map((s) => s[slot]!.id);

describe('the catalog', () => {
	test('every slot has a free default that sets nothing, and an alternative', () => {
		// A style slot may start with its one painted set: more come as they're painted.
		for (const [game, slots] of Object.entries(SLOTS)) {
			for (const sl of slots) {
				const skins = SKINS.filter((s) => s.game === game && s.slot === sl.id);
				expect(skins[0]!.free).toBe(true);
				expect(skins[0]!.vars).toEqual({});
				expect(skins[0]!.theme).toBeUndefined();
				expect(skins.length).toBeGreaterThanOrEqual(sl.id === 'style' ? 1 : 2);
			}
		}
	});

	test('a style slot gives every skin an art set; themes are known ones', () => {
		for (const s of SKINS) {
			if (s.slot === 'style') expect(s.art, s.id).toBeTruthy();
			if (s.theme) expect(themeById(s.theme).id, s.id).toBe(s.theme);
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

	test('packs hold paid skins of their own game, and every paid skin is in a pack', () => {
		for (const p of PACKS) {
			for (const id of p.skins) {
				const s = SKINS.find((x) => x.id === id);
				expect(s?.game).toBe(p.game);
				expect(s?.free).toBe(false);
			}
		}
		// a style is a whole art set and theme already: it sells on its own
		for (const s of SKINS.filter((x) => !x.free && x.slot !== 'style')) {
			expect(PACKS.some((p) => p.skins.includes(s.id))).toBe(true);
		}
		expect(ITEMS).toContain('hearts-back-ember');
		expect(ITEMS).toContain('hearts-pack-club');
		expect(ITEMS).not.toContain('hearts-back-graphite');
	});

	test('the server prices in coins exactly what the catalog sells', async () => {
		const list = (await Bun.file(
			new URL('../../../../server/store-prices.json', import.meta.url)
		).json()) as { coins: Record<string, number> };
		expect(Object.keys(list.coins).sort()).toEqual([...ITEMS].sort());
	});

	test('two-tone colours follow the theme; nothing outside the slot leaks into the style', () => {
		const board = SKINS.find((s) => s.id === 'quayside-board-winter')!;
		expect(skinStyle(board)).toContain('--qs-water: light-dark(#2a5a78, #1b4058)');
		const sneaky = { ...board, vars: { ...board.vars, '--seat-0': '#000000' } };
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
		const r = resolveLooks(
			'hearts',
			4,
			[['hearts-table-midnight'], ['hearts-back-graphite'], [], []],
			[]
		);
		expect(ids(r, 'cardBack')).toEqual([
			'hearts-back-iris',
			'hearts-back-graphite',
			'hearts-back-iris',
			'hearts-back-iris'
		]);
		expect(ids(r, 'table')).toEqual(Array(4).fill('hearts-table-midnight'));
		expect(r.room).toContain('--table: #1f2b4a');
		expect(r.seats[1]).toContain('--back-a: #4a505b');
		expect(r.seats[0]).toBe('');
	});

	test('a paid skin without a badge falls back to the default (a forced skin)', () => {
		const r = resolveLooks('hearts', 2, [[], ['hearts-back-ember']], [null, null]);
		expect(ids(r, 'cardBack')).toEqual(['hearts-back-iris', 'hearts-back-iris']);
		// A badge for something else doesn't help.
		const r2 = resolveLooks(
			'hearts',
			2,
			[[], ['hearts-back-ember']],
			[null, { items: ['hearts-back-lagoon'] }]
		);
		expect(ids(r2, 'cardBack')[1]).toBe('hearts-back-iris');
	});

	test('a paid skin shows when owned on its own or through a pack', () => {
		const looks = [['hearts-back-ember'], ['hearts-back-lagoon']];
		const r = resolveLooks('hearts', 2, looks, [
			{ items: ['hearts-back-ember'] },
			{ items: ['hearts-pack-club'] }
		]);
		expect(ids(r, 'cardBack')).toEqual(['hearts-back-ember', 'hearts-back-lagoon']);
		// A pack doesn't unlock skins outside it.
		const r2 = resolveLooks(
			'hearts',
			1,
			[['hearts-table-claret']],
			[{ items: ['hearts-pack-club'] }]
		);
		expect(ids(r2, 'table')).toEqual(['hearts-table-slate']);
	});

	test('wrong game, wrong slot or unknown ids fall back to the default', () => {
		const r = resolveLooks(
			'quayside',
			1,
			[
				[
					'hearts-table-midnight',
					'quayside-rim-brass-x',
					'marchwall-lowpoly',
					'quayside-board-sandstone'
				]
			],
			[]
		);
		expect(ids(r, 'board')).toEqual(['quayside-board-sandstone']);
		expect(ids(r, 'marker')).toEqual([defaultSkin('quayside', 'marker').id]);
		// A seat skin named in a room slot's place does nothing there.
		const r2 = resolveLooks('quayside', 1, [['quayside-rim-brass']], []);
		expect(ids(r2, 'board')).toEqual(['quayside-board-printed']);
		expect(ids(r2, 'marker')).toEqual(['quayside-rim-brass']);
	});

	test("room slots are seat 0's, whatever the others ask for", () => {
		const r = resolveLooks(
			'quayside',
			3,
			[['quayside-board-sandstone'], ['quayside-board-lantern'], ['quayside-board-winter']],
			[null, { items: ['quayside-pack-lantern'] }, null]
		);
		expect(ids(r, 'board')).toEqual(Array(3).fill('quayside-board-sandstone'));
		// Seat 0's paid board needs seat 0's badge.
		const r2 = resolveLooks(
			'quayside',
			2,
			[['quayside-board-lantern'], []],
			[null, { items: ['quayside-pack-lantern'] }]
		);
		expect(ids(r2, 'board')).toEqual(Array(2).fill('quayside-board-printed'));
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
});
