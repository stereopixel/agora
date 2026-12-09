import { describe, expect, test } from 'bun:test';
import type { Event } from '#lib/engine/briarwood.js';
import type { Beat } from './beats.js';
import { fxFor, fxOfEvents, gladeAt, seatAt } from './fx.js';
import { TIMING } from './events.svelte.js';
import { FX } from '#lib/fx/fx.js';

const battle = (over: Partial<Extract<Beat, { kind: 'battle' }>> = {}): Beat => ({
	kind: 'battle',
	glade: 4,
	attacker: 0,
	defender: 1,
	dice: [3, 1],
	hits: [3, 1],
	losses: [
		{ faction: 'eyrie', warriors: 2, buildings: ['eyrie'], tokens: [] },
		{ faction: 'marquise', warriors: 1, buildings: [], tokens: [] }
	],
	...over
});

describe('a battle', () => {
	test('a claw over the glade, then a spark per piece lost, then smoke and a thud', () => {
		const fx = fxFor(battle());
		expect(fx[0]).toMatchObject({ id: 'claw', at: gladeAt(4), flip: false });
		expect(fx.filter((f) => f.id === 'spark')).toHaveLength(4);
		expect(fx.map((f) => f.id)).toContain('poof');
		expect(fx.map((f) => f.id)).toContain('thud');
		// in order, every one after the claw
		const delays = fx.map((f) => f.delay ?? 0);
		expect(delays).toEqual([...delays].sort((a, b) => a - b));
	});

	test('the swipe comes from the attacker’s side', () => {
		expect(fxFor(battle({ attacker: 2, defender: 0 }))[0].flip).toBe(true);
	});

	test('nothing lost: just the claw', () => {
		expect(fxFor(battle({ losses: [] })).map((f) => f.id)).toEqual(['claw']);
	});

	test('a battle whose glade has scrolled out plays nothing', () => {
		expect(fxFor(battle({ glade: null }))).toEqual([]);
	});

	test('every effect starts well before the beat ends', () => {
		for (const f of fxFor(battle())) expect(f.delay ?? 0).toBeLessThan(TIMING.battle / 2);
	});
});

describe('the other beats', () => {
	const all: Beat[] = [
		{ kind: 'ambush', seat: 1, foiled: false },
		{ kind: 'uprising', seat: 2, glade: 7 },
		{ kind: 'explored', seat: 3, glade: 9, item: 'boots' },
		{ kind: 'quest', seat: 3, face: 1 },
		{ kind: 'disgraced', seat: 1, lost: 2 },
		{ kind: 'dominance', seat: 0, face: 3 },
		{ kind: 'coalition', seat: 3, partner: 1 },
		{ kind: 'regard', faction: 'eyrie', standing: 'hostile' },
		{ kind: 'forfeit', seat: 0 },
		{ kind: 'crafted', seat: 0, face: 2 },
		{ kind: 'turn', seat: 1 }
	];

	test('each is known, and only uses effects in the registry', () => {
		for (const b of all) for (const f of fxFor(b, 5)) expect(FX[f.id]).toBeDefined();
	});

	test('an ambush plays in the battle’s glade, and not without one', () => {
		expect(fxFor(all[0], 5)).toEqual([{ id: 'flurry', at: gladeAt(5), delay: 100 }]);
		expect(fxFor(all[0], null)).toEqual([]);
	});

	test('an uprising shakes the glade in the Alliance’s colour', () => {
		const fx = fxFor(all[1]);
		expect(fx.map((f) => f.id)).toEqual(['thud', 'poof']);
		expect(fx[1].seat).toBe(2);
	});

	test('treasure on the board, gains on the seat', () => {
		expect(fxFor(all[2])[0]).toMatchObject({ id: 'chest', at: gladeAt(9) });
		expect(fxFor(all[5])[0]).toMatchObject({ id: 'beam', at: seatAt(0), seat: 0 });
	});

	test('a new turn, a change of standing, a forfeit: no effect', () => {
		for (const b of all.slice(7, 9).concat(all[10])) expect(fxFor(b)).toEqual([]);
	});
});

describe('events without a beat', () => {
	const ev = (e: Partial<Event> & { type: Event['type'] }) => e as Event;

	test('a building settles with dust, once per glade', () => {
		const fx = fxOfEvents([
			ev({ type: 'placed', seat: 0, glade: 2, building: 'mill', token: null, warriors: 0 }),
			ev({ type: 'placed', seat: 0, glade: 2, building: 'mill', token: null, warriors: 0 }),
			ev({ type: 'placed', seat: 0, glade: 3, building: null, token: null, warriors: 2 })
		]);
		expect(fx).toEqual([{ id: 'landing', at: gladeAt(2) }]);
	});

	test('points scored burst on the scorer’s panel', () => {
		const fx = fxOfEvents([
			ev({ type: 'scored', seat: 2, points: 3 }),
			ev({ type: 'scored', seat: 1, points: 0 })
		]);
		expect(fx).toMatchObject([{ id: 'burst', at: seatAt(2) }]);
	});

	test('pieces lost outside a battle go up in smoke; in a battle, the beat shows them', () => {
		const removed = ev({
			type: 'removed',
			glade: 6,
			faction: 'eyrie',
			warriors: 1,
			buildings: [],
			tokens: []
		});
		expect(fxOfEvents([removed])).toEqual([{ id: 'poof', at: gladeAt(6) }]);
		expect(
			fxOfEvents([ev({ type: 'battle', glade: 6, attacker: 0, defender: 1 }), removed])
		).toEqual([]);
	});
});
