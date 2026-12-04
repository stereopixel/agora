import { describe, expect, test } from 'bun:test';
import type { Event } from '#lib/engine/briarwood.js';
import { happened } from './beats.js';

const battle: Event = { type: 'battle', glade: 4, attacker: 0, defender: 1 };
const rolled: Event = { type: 'rolled', dice: [3, 1], attacker: 2, defender: 1 };
const removed = (glade: number, faction: 'eyrie' | 'marquise'): Event => ({
	type: 'removed',
	glade,
	faction,
	warriors: 1,
	buildings: [],
	tokens: []
});

describe('happened', () => {
	test('a roll knows its battle, even one declared before, and gathers its losses', () => {
		const events = [
			battle,
			rolled,
			removed(4, 'eyrie'),
			removed(4, 'marquise'),
			removed(7, 'eyrie')
		];
		const h = happened(events, 4, 0);
		expect(h.beats).toEqual([
			{
				kind: 'battle',
				glade: 4,
				attacker: 0,
				defender: 1,
				dice: [3, 1],
				hits: [2, 1],
				losses: [
					{ faction: 'eyrie', warriors: 1, buildings: [], tokens: [] },
					{ faction: 'marquise', warriors: 1, buildings: [], tokens: [] }
				]
			}
		]);
		expect(h.hit).toEqual([4, 7]);
	});

	test('only fresh events count', () => {
		const events: Event[] = [{ type: 'scored', seat: 0, points: 3 }, battle];
		const h = happened(events, 1, 0);
		expect(h.beats).toEqual([]);
		expect(h.gains.size).toBe(0);
	});

	test('points and cards add up per seat, and cards fly from where they came', () => {
		const h = happened(
			[
				{ type: 'scored', seat: 1, points: 2 },
				{ type: 'scored', seat: 1, points: 1 },
				{ type: 'drew', seat: 2, count: 5 },
				{ type: 'robbed', thief: 0, victim: 2 },
				{ type: 'supporter', seat: 1 }
			],
			5,
			0
		);
		expect(h.gains.get(1)).toEqual([
			{ kind: 'point', n: 3 },
			{ kind: 'supporter', n: 1 }
		]);
		expect(h.gains.get(2)).toEqual([{ kind: 'card', n: 4 }]);
		expect(h.gains.get(0)).toEqual([{ kind: 'card', n: 1 }]);
		expect(h.trips.filter((t) => t.from === 'board' && t.to === 2)).toHaveLength(3);
		expect(h.trips).toContainEqual({ from: 2, to: 0, kind: 'card' });
	});

	test('a card given and taken back leaves no pill', () => {
		const h = happened(
			[
				{ type: 'drew', seat: 1, count: 1 },
				{ type: 'discarded', seat: 1, faces: [3] }
			],
			2,
			0
		);
		expect(h.gains.has(1)).toBe(false);
	});

	test('everyone’s moves and pieces are pointed out, yours too', () => {
		const events: Event[] = [
			{ type: 'moved', seat: 0, from: 1, to: 2, count: 2 },
			{ type: 'moved', seat: 1, from: 3, to: 4, count: 1 },
			{ type: 'placed', seat: 1, glade: 6, building: 'eyrie', token: null, warriors: 0 }
		];
		const h = happened(events, 3, 0);
		expect(h.placed).toEqual([2, 4, 6]);
		expect(h.trail).toEqual([
			{ from: 1, to: 2, count: 2 },
			{ from: 3, to: 4, count: 1 }
		]);
	});

	test('a faction merely warming to the Vagabond is no beat; turning hostile is', () => {
		const h = happened(
			[
				{ type: 'regard', faction: 'eyrie', standing: 'civil' },
				{ type: 'regard', faction: 'alliance', standing: 'hostile' }
			] as Event[],
			2,
			0
		);
		expect(h.beats).toEqual([{ kind: 'regard', faction: 'alliance', standing: 'hostile' }]);
	});
});

describe('what shows on the woods, your own moves too', () => {
	test('every placement and move says what arrived, in whose colour', () => {
		const h = happened(
			[
				{ type: 'placed', seat: 0, glade: 2, building: 'mill', token: null, warriors: 0 },
				{ type: 'placed', seat: 0, glade: 3, building: null, token: null, warriors: 2 },
				{ type: 'moved', seat: 1, from: 4, to: 5, count: 3 }
			],
			3,
			0
		);
		expect(h.pops).toEqual([
			{ glade: 2, seat: 0, text: '+ mill' },
			{ glade: 3, seat: 0, text: '+2' },
			{ glade: 5, seat: 1, text: '+3' }
		]);
		expect(h.placed).toEqual([2, 3, 5]);
		expect(h.trail).toHaveLength(1);
	});

	test('a new turn and a crafted card each get a short beat', () => {
		const h = happened(
			[
				{ type: 'crafted', seat: 1, face: 3 },
				{ type: 'turn', seat: 0 }
			],
			2,
			0
		);
		expect(h.beats).toEqual([
			{ kind: 'crafted', seat: 1, face: 3 },
			{ kind: 'turn', seat: 0 }
		]);
	});
});
