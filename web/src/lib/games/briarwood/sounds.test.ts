import { describe, expect, test } from 'bun:test';
import { OTHERS } from '#lib/audio/cue.js';
import type { Event } from '#lib/engine/briarwood.js';
import { BRIARWOOD_SOUNDS } from './sound-ids.js';
import { endCue, eventCue } from './sounds.js';

const events: Event[] = [
	{ type: 'moved', seat: 1, from: 0, to: 1, count: 2 },
	{ type: 'placed', seat: 1, glade: 1, building: 'mill', token: null, warriors: 0 },
	{ type: 'placed', seat: 1, glade: 1, building: null, token: 'timber', warriors: 0 },
	{ type: 'battle', glade: 1, attacker: 1, defender: 0 },
	{ type: 'rolled', dice: [2, 1], attacker: 2, defender: 1 },
	{ type: 'drew', seat: 1, count: 2 },
	{ type: 'robbed', thief: 1, victim: 0 },
	{ type: 'crafted', seat: 1, face: 3 }
];

describe('the woods sound like the woods', () => {
	test('every happening plays one of the game’s own sounds, never a card table’s', () => {
		for (const e of events)
			expect(BRIARWOOD_SOUNDS as readonly string[]).toContain(eventCue(e, 0, 4)!.id);
	});
	test('others are quieter and panned, yours full and centred', () => {
		expect(eventCue(events[0], 0, 4)!.gain).toBe(OTHERS);
		expect(eventCue(events[0], 1, 4)).toMatchObject({ gain: 1, pan: 0 });
	});
	test('a card taken face down sounds like any other', () => {
		expect(eventCue(events[6], 0, 4)!.id).toBe(eventCue(events[5], 0, 4)!.id);
	});
	test('the end is a win only for the winner', () => {
		expect([endCue(1).id, endCue(2).id]).toEqual(['ui.win', 'ui.lose']);
	});
});
