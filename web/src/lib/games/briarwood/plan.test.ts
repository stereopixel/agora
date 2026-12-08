import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { Action, ActionOf, Item, PublicView, WItem } from '#lib/engine/briarwood.js';
import { BOARDS } from './data.js';
import { pack, ruledRegion, ruler, settlesPack } from './model.js';
import {
	aidChoices,
	arrangeCraft,
	buildingSlots,
	craftSlots,
	swapIn,
	tapShare,
	timberSlots,
	withinSlots,
	changeAid,
	edictActions,
	edictGlade,
	legalMoves,
	marchNext,
	moveTargets,
	ofType,
	otherTargets,
	pickEdict,
	toggleSupporter,
	turnSteps
} from './plan.js';

const all = views as unknown as Record<string, { public: PublicView; legal: Action[] }>;

describe('Briarwood move planning', () => {
	test('the board rule matches the engine (R2.5, R7.2.2)', () => {
		for (const v of Object.values(all))
			// the Burrow (a thirteenth glade) is always the Duchy's: the board doesn't plan into it
			for (const g of v.public.glades.slice(0, 12)) expect(ruler(g)).toBe(g.ruler);
	});

	test('march origins and destinations come from the legal moves', () => {
		const { legal } = all.marquise;
		const moves = legalMoves(ofType(legal, 'march'));
		expect(moves.length).toBeGreaterThan(0);
		const from = [...moveTargets(moves, null)][0];
		for (const to of moveTargets(moves, from))
			expect(BOARDS[all.marquise.public.board].glades[from].neighbours).toContain(to);
	});

	test('a second move is offered after the first', () => {
		const { public: pub, legal } = all.marquise;
		const first = legalMoves(ofType(legal, 'march'))[0];
		expect(marchNext(pub, 'marquise', [first]).length).toBeGreaterThan(0);
	});

	test('a tapped glade picks an Edict action of the current column', () => {
		const { public: pub, legal } = all.eyrie;
		const col = pub.edict[pub.turn!.column].column;
		const opts = edictActions(legal, col);
		expect(opts.length).toBeGreaterThan(0);
		const g = edictGlade(opts[0])!;
		const a = pickEdict(opts, g, new Set());
		expect(a && edictGlade(a)).toBe(g);
	});

	test('the turn steps follow the stage', () => {
		expect(turnSteps({ type: 'day' }).map((s) => [s.now, s.done])).toEqual([
			[false, true],
			[true, false],
			[false, false]
		]);
	});

	test('tapping supporters swaps them within the cost', () => {
		const [a, b, c] = [1, 2, 3].map((card) => ({ card, face: card }));
		expect(toggleSupporter([a, b], c, 2)).toEqual([b, c]);
		expect(toggleSupporter([a, b], a, 2)).toEqual([b]);
		expect(toggleSupporter([b], a, 2)).toEqual([b, a]);
	});

	test('night moves are planned like any other', () => {
		const { legal } = all.raids;
		expect(legalMoves(ofType(legal, 'raidMove')).length).toBeGreaterThan(0);
	});
});

describe('the Vagabond', () => {
	const aid = (target: number, item: number, take: 'bag' | null): Action => ({
		type: 'aid',
		target,
		item,
		card: 7,
		take
	});
	const legal = [aid(0, 0, null), aid(0, 1, null), aid(1, 0, null), aid(1, 0, 'bag')];

	test('changes one part of an aid and keeps the others where it can', () => {
		const a = legal[1] as ActionOf<'aid'>;
		expect(aidChoices(legal, a, 'target')).toEqual([0, 1]);
		expect(aidChoices(legal, a, 'item')).toEqual([0, 1]);
		expect(changeAid(legal, a, 'target', 1)).toEqual(legal[2] as ActionOf<'aid'>);
		expect(changeAid(legal, legal[3] as ActionOf<'aid'>, 'take', null)).toEqual(
			legal[2] as ActionOf<'aid'>
		);
	});

	test('offers each seat a move may be aimed at, only when there is a choice', () => {
		const fights: Action[] = [
			{ type: 'battle', glade: 2, defender: 1 },
			{ type: 'battle', glade: 2, defender: 3 },
			{ type: 'battle', glade: 5, defender: 1 }
		];
		expect(otherTargets(fights, fights[0]).map((c) => c.seat)).toEqual([1, 3]);
		expect(otherTargets(fights, fights[2])).toEqual([]);
	});

	test('an over-full pack is settled only from the pack, not a track', () => {
		const item = (i: Item, up = true): WItem => ({ item: i, up, damaged: false, ruin: false });
		const items = [
			item('coins'),
			...['boots', 'sword', 'torch', 'hammer', 'bag'].map((i) => item(i as Item, false)),
			item('crossbow'),
			item('boots')
		];
		expect(pack(items)).toEqual({ held: 7, limit: 6 });
		expect(settlesPack(items, [1])).toBe(true);
		expect(settlesPack(items, [0])).toBe(false);
		expect(settlesPack(items, [1, 2])).toBe(false);
	});

	test('the design views’ planned choices come from the engine’s offers', () => {
		const day = all.vagabond;
		for (const a of ofType(day.legal, 'travel')) expect(a.to).toBeLessThan(12);
		expect(ofType(all.refresh.legal, 'refresh').length).toBeGreaterThan(0);
		expect(ofType(all.damage.legal, 'damage').length).toBeGreaterThan(0);
	});
});

describe('Briarwood shares', () => {
	const pub = (): PublicView => structuredClone(all.marquise.public);

	test('timber pays from the ruled glades joined to the building (R6.5.4.II)', () => {
		const p = pub();
		for (const g of p.glades) {
			g.warriors = [0, 0, 0, 0, 0, 0, 0, 0, 0];
			g.buildings = [];
			g.tokens = [];
		}
		const board = BOARDS[p.board];
		const [a, b] = board.paths[0];
		const far = board.glades.findIndex(
			(g) => g.index !== a && g.index !== b && !g.neighbours.some((n) => n === a || n === b)
		);
		for (const g of [a, b, far]) {
			p.glades[g].warriors = [2, 0, 0, 0, 0, 0, 0, 0, 0];
			p.glades[g].tokens = ['timber'];
		}
		expect(ruledRegion(board, p.glades, 'marquise', a)).toEqual([a, b].sort((x, y) => x - y));
		expect(timberSlots(p, a).map((s) => s.glade)).toEqual([a, b].sort((x, y) => x - y));
	});

	test('a tap moves a pick to another glade within what each holds', () => {
		const slots = [
			{ glade: 1, cap: 2 },
			{ glade: 4, cap: 1 }
		];
		const fits = (g: number[]) => withinSlots(slots, g);
		expect(swapIn([1, 1], 4, fits)).toEqual([1, 4]);
		expect(swapIn([1, 4], 1, fits)).toEqual([1, 1]);
		expect(swapIn([1, 4], 4, fits)).toBeNull();
		expect(swapIn([1, 1], 1, fits)).toBeNull();
		// A glade already giving all it can gives one back instead.
		expect(tapShare([1, 1], 1, slots, fits)).toEqual([1, 4]);
		expect(tapShare([1, 4], 4, slots, fits)).toEqual([1, 1]);
		expect(tapShare([1, 1], 4, slots, fits)).toEqual([1, 4]);
	});

	test('crafting glades follow the cost icons, and used pieces are gone (R4.1.1)', () => {
		const p = pub();
		for (const g of p.glades) g.buildings = [];
		const [x, y] = [p.glades[0], p.glades.find((g) => g.suit !== p.glades[0].suit)!];
		x.buildings = ['workshop', 'workshop'];
		y.buildings = ['workshop'];
		const [i, j] = [p.glades.indexOf(x), p.glades.indexOf(y)];
		p.turn!.activated = p.glades.map((_, g) => (g === i ? 1 : 0));
		expect(craftSlots(p, 'marquise')).toEqual(
			[
				{ glade: i, cap: 1 },
				{ glade: j, cap: 1 }
			].sort((a, b) => a.glade - b.glade)
		);
		const cost = [{ suit: y.suit! }, 'any' as const];
		expect(arrangeCraft(p, cost, [i, j])).toEqual([j, i]);
		expect(arrangeCraft(p, cost, [i, i])).toBeNull();
		expect(buildingSlots(p, 'workshop').find((s) => s.glade === i)?.cap).toBe(2);
	});
});
