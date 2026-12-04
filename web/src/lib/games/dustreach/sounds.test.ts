import { describe, expect, test } from 'bun:test';
import type { Event } from '#lib/engine/dustreach.js';
import { endCue, eventCues } from './sounds.js';

const ids = (cs: { id: string }[]) => cs.map((c) => c.id);

describe('eventCues', () => {
	test('a flip, a step and a blight each have a sound; the Sleepers are quieter than you', () => {
		const ev: Event[] = [
			{ type: 'flipped', hex: 3, face: 1 },
			{ type: 'moved', from: 3, to: 4, face: 1 },
			{ type: 'blighted', hex: 4 }
		];
		const cs = eventCues(ev, 0, 2);
		expect(ids(cs)).toEqual(['card.flip', 'card.move', 'ui.notice']);
		expect(cs[1].gain).toBeLessThan(1);
	});

	test('a kill is full volume for you, quieter and panned for others', () => {
		const [mine] = eventCues([{ type: 'claimed', seat: 0, face: 1, vp: 4 }], 0, 3);
		const [theirs] = eventCues([{ type: 'claimed', seat: 2, face: 1, vp: 4 }], 0, 3);
		expect(mine).toMatchObject({ id: 'coin', gain: 1, pan: 0 });
		expect(theirs.gain).toBeLessThan(1);
		expect(theirs.pan).not.toBe(0);
	});

	test('a lost Port and the end', () => {
		expect(ids(eventCues([{ type: 'portLost', seat: 1 }], 0, 2))).toEqual(['ui.lose']);
		expect(endCue(1, false).id).toBe('ui.win');
		expect(endCue(1, true).id).toBe('ui.lose');
		expect(endCue(2, false).id).toBe('ui.lose');
	});
});
