import { describe, expect, test } from 'bun:test';
import views from '#lib/design/taproom-views.json';
import type { Action, PublicView, Space } from '#lib/engine/taproom.js';
import { RULES } from './data.js';
import {
	dieFor,
	fits,
	improveCost,
	liftsFor,
	liftsLeft,
	loose,
	nextToCollect,
	ofType,
	spacesFor,
	spilt,
	worthImproving
} from './plan.js';

const at = (k: keyof typeof views) => {
	const v = views[k] as unknown as { public: PublicView; legal: Action[] };
	return { pub: v.public, legal: v.legal, me: structuredClone(v.public.players[0]) };
};
const name = (s: Space) => (s.type === 'table' ? `table${s.index}` : s.type);

describe('where a die fits', () => {
	test('what the draft shows is what the engine then allows (T3)', () => {
		for (const k of ['plan', 'four'] as const) {
			const { me, legal } = at(k);
			const empty = me.dice.every((d) => !d.at);
			for (const d of loose(me)) {
				const engine = spacesFor(legal, d.id).map(name).sort();
				const ours = fits(me, d.value).map(name).sort();
				// before any die is placed the two agree exactly; after, places have filled up
				if (empty) expect(ours).toEqual(engine);
				else for (const s of engine) expect(ours).toContain(s);
			}
		}
	});
	test('a 6 never counts as a 1, and a lift only goes up', () => {
		const { me } = at('plan');
		expect(liftsFor(me, { type: 'brewer' }, 1)).toBe(0);
		expect(liftsFor(me, { type: 'brewer' }, 4)).toBe(2);
		expect(liftsFor(me, { type: 'monk' }, 6)).toBeNull();
		expect(liftsFor(me, { type: 'cashbox' }, 2)).toBe(0);
	});
	test('lifts are spent by the dice that needed them', () => {
		const { me } = at('plan');
		me.dishCap = 2;
		me.dice = [{ id: 1, value: 4, white: true, at: { type: 'monk' } }];
		expect(liftsLeft(me)).toBe(1);
	});
	test('tapping a place takes the one die that fits it best, or asks when several would', () => {
		const { me } = at('plan');
		const place = (die: number, space: Space): Action => ({ type: 'place', die, space });
		me.dice = [
			{ id: 1, value: 5, white: true, at: null },
			{ id: 2, value: 4, white: true, at: null },
			{ id: 3, value: 5, white: true, at: null }
		];
		const monk: Space = { type: 'monk' };
		const box: Space = { type: 'cashbox' };
		const legal = [1, 2, 3].flatMap((d) => [place(d, monk), place(d, box)]);
		expect(dieFor(legal, me, monk)?.value).toBe(5);
		expect(dieFor(legal, me, box)).toBeNull();
	});
});

describe('serving', () => {
	test('Collect all: guests first and the Monk last, whatever order the dice were placed in', () => {
		const { me } = at('plan');
		const spaces: Space[] = [
			{ type: 'monk' },
			{ type: 'brewer' },
			{ type: 'table', index: 1 },
			{ type: 'cashbox' }
		];
		me.dice = spaces.map((s, id) => ({ id, value: 5, white: true, at: s }));
		const order: string[] = [];
		while (me.dice.length) {
			const legal = me.dice.map((d): Action => ({ type: 'remove', die: d.id }));
			const d = nextToCollect(legal, me)!;
			order.push(d.at!.type);
			me.dice = me.dice.filter((x) => x.id !== d.id);
		}
		expect(order).toEqual(['table', 'cashbox', 'brewer', 'monk']);
	});
	test('a tile you could improve before its die pays is pointed out, once the guests have paid', () => {
		const { me } = at('plan');
		const legal: Action[] = [
			{ type: 'upgrade', tile: 'cashbox', returns: 0 },
			{ type: 'upgrade', tile: 'safe', returns: 0 }
		];
		me.dice = [{ id: 1, value: 2, white: true, at: { type: 'cashbox' } }];
		expect(worthImproving(legal, me)).toEqual(['cashbox']);
		me.dice.push({ id: 2, value: 2, white: true, at: { type: 'table', index: 0 } });
		expect(worthImproving(legal, me)).toEqual([]);
	});
	test('closing loses what is over what you keep (T8.1)', () => {
		const { me } = at('spend');
		me.thalers = 8;
		me.beer = 2;
		me.upgraded = me.upgraded.map(() => false);
		expect(spilt(me)).toEqual({ thalers: 6, beer: 0 });
		me.upgraded[5] = true;
		expect(spilt(me)).toEqual({ thalers: 3, beer: 0 });
		me.thalers = 5;
		expect(spilt(me)).toBeNull();
	});
	test('cards given back lower the price, never under 0 (T5.3)', () => {
		expect(improveCost('server', 0)).toBe(12);
		expect(improveCost('server', 2)).toBe(4);
		expect(improveCost('server', 4)).toBe(0);
		expect(improveCost('safe', 3)).toBe(6);
	});
	test('the engine offers what the rows light', () => {
		const { legal } = at('spend');
		expect(ofType(legal, 'buy').length).toBeGreaterThan(0);
		expect(RULES.nobleCosts).toEqual([9, 14, 18]);
	});
});
