import { describe, expect, test } from 'bun:test';
import type { Event } from '#lib/engine/emberholm.js';
import type { Beat } from './events.svelte.js';
import { beatCues, eventCues } from './sounds.js';

const ids = (cs: { id: string }[]) => cs.map((c) => c.id);

describe('eventCues', () => {
	test('building sounds by piece, yours at full volume, others quieter and panned', () => {
		const ev: Event[] = [
			{ type: 'built', seat: 0, piece: 'road', at: 1 },
			{ type: 'built', seat: 3, piece: 'city', at: 4 }
		];
		const [mine, theirs] = eventCues(ev, 0, 4);
		expect(mine).toMatchObject({ id: 'emberholm.road', gain: 1, pan: 0 });
		expect(theirs.id).toBe('emberholm.city');
		expect(theirs.gain).toBeLessThan(1);
		expect(theirs.pan).not.toBe(0);
	});

	test('the end: a win for you, a loss for anyone else winning', () => {
		expect(ids(eventCues([{ type: 'won', seat: 1, relics: 0 }], 1, 3))).toEqual(['ui.win']);
		expect(ids(eventCues([{ type: 'won', seat: 2, relics: 0 }], 1, 3))).toEqual(['ui.lose']);
	});

	test('losing longest road makes no sound; taking it does', () => {
		expect(eventCues([{ type: 'bonus', bonus: 'road', seat: null }], 0, 3)).toEqual([]);
		expect(ids(eventCues([{ type: 'bonus', bonus: 'road', seat: 1 }], 0, 3))).toEqual([
			'emberholm.honour'
		]);
	});

	test('events a beat already shows are not sounded twice', () => {
		const shown: Event[] = [
			{ type: 'rolled', seat: 0, dice: [3, 4] },
			{ type: 'produced', gains: [], from: [] },
			{ type: 'bought', seat: 0 },
			{ type: 'took', seat: 0, from: 1, got: true }
		];
		expect(eventCues(shown, 0, 3)).toEqual([]);
	});
});

describe('expansion cues', () => {
	test('Ashfleet: the fleet grows louder as it nears, guards sound by who moved them', () => {
		const [far] = eventCues([{ type: 'ash', event: { type: 'fleet', step: 1 } }], 0, 3);
		const [near] = eventCues([{ type: 'ash', event: { type: 'fleet', step: 5 } }], 0, 3);
		expect(near.gain!).toBeGreaterThan(far.gain!);
		const [mine, theirs] = eventCues(
			[
				{ type: 'ash', event: { type: 'raised', seat: 0, at: 3 } },
				{ type: 'ash', event: { type: 'raised', seat: 1, at: 4 } }
			],
			0,
			3
		);
		expect(mine.gain).toBe(1);
		expect(theirs.gain).toBeLessThan(1);
	});

	test('events a beat shows (landing, shield, pillage, vein picks) are left to the beat', () => {
		const shown: Event[] = [
			{ type: 'ash', event: { type: 'attack', fleet: 3, island: 2, held: true } },
			{ type: 'ash', event: { type: 'shield', seat: 1 } },
			{ type: 'ash', event: { type: 'pillaged', seat: 1, at: 2 } },
			{ type: 'ash', event: { type: 'event', face: 2 } },
			{ type: 'tide', event: { type: 'picked', seat: 1, took: [1, 0, 0, 0, 0] } }
		];
		expect(eventCues(shown, 0, 3)).toEqual([]);
	});

	test('Tidewild: ships, the corsair and landfall each have a sound', () => {
		const ev: Event[] = [
			{ type: 'tide', event: { type: 'ship', seat: 0, at: 1 } },
			{ type: 'tide', event: { type: 'corsair', seat: 0, hex: 2 } },
			{ type: 'tide', event: { type: 'landfall', seat: 0, at: 3, points: 1 } }
		];
		expect(ids(eventCues(ev, 0, 3))).toEqual([
			'emberholm.ship',
			'emberholm.corsair',
			'emberholm.landfall'
		]);
	});
});

describe('beatCues', () => {
	test('a roll rattles; production lands after it and only sounds if someone got goods', () => {
		const roll: Beat = { kind: 'roll', seat: 1, dice: [2, 5], face: null };
		expect(beatCues(roll, 0, 3)[0]).toMatchObject({ id: 'dice.roll', gain: 0.5 });
		const none: Beat = {
			kind: 'produce',
			yields: [],
			moves: [],
			mine: [0, 0, 0, 0, 0, 0, 0, 0],
			short: [],
			roll: null
		};
		expect(beatCues(none, 0, 3)).toEqual([]);
		const got: Beat = { ...none, mine: [1, 0, 0, 0, 0, 0, 0, 0] };
		expect(beatCues(got, 0, 3)).toEqual([{ id: 'emberholm.harvest', delay: 0.5 }]);
	});

	test('a theft is panned to the thief and says nothing about the card', () => {
		const theft: Beat = {
			kind: 'cards',
			moves: [],
			mine: [0, 0, 0, 0, 0, 0, 0, 0],
			from: 3,
			events: [],
			theft: { thief: 3, victim: 0 }
		};
		const [c] = beatCues(theft, 0, 4);
		expect(c.id).toBe('card.move');
		expect(c.pan).toBeGreaterThan(0);
	});
});
