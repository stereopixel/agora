import { describe, expect, test } from 'bun:test';
import type { Event } from '#lib/engine/emberholm.js';
import { eventCues } from './sounds.js';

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

	test('losing longest road makes no sound; taking it does', () => {
		expect(eventCues([{ type: 'bonus', bonus: 'road', seat: null }], 0, 3)).toEqual([]);
		expect(ids(eventCues([{ type: 'bonus', bonus: 'road', seat: 1 }], 0, 3))).toEqual([
			'emberholm.honour'
		]);
	});

	test('what the story sounds itself is not sounded twice', () => {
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

	test('the landing, a Shield, a pillage and vein picks belong to the story', () => {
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
