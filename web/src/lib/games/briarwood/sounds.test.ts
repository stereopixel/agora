import { describe, expect, test } from 'bun:test';
import { UI_SOUNDS } from '#lib/audio/ids.js';
import views from '#lib/design/briarwood-views.json';
import type { Event, PublicView } from '#lib/engine/briarwood.js';
import { happened } from './beats.js';
import { BRIARWOOD_SOUNDS } from './sound-ids.js';
import { beatCues, endCue, eventCues } from './sounds.js';

const ids = (cs: { id: string }[]) => cs.map((c) => c.id);
const known = new Set<string>([...UI_SOUNDS, ...BRIARWOOD_SOUNDS]);

describe('Briarwood sounds', () => {
	test('every cue of every design state’s events is a sound that exists', () => {
		for (const v of Object.values(views as unknown as Record<string, { public: PublicView }>)) {
			const { events, seats } = v.public;
			const cues = [
				...eventCues(events, 0, seats),
				...happened(events, events.length, 0).beats.flatMap((b) => beatCues(b, 0, seats))
			];
			for (const c of cues) expect(known.has(c.id), c.id).toBe(true);
		}
	});

	test('with effects playing, a battle and a find are left to the effects; without, the game sounds them', () => {
		const ev: Event[] = [
			{ type: 'rolled', dice: [1, 2], attacker: 1, defender: 1 },
			{ type: 'explored', seat: 1, glade: 3, item: 'boots' }
		];
		const beats = happened(ev, ev.length, 0).beats;
		const battle = beats.find((b) => b.kind === 'battle');
		expect(battle).toBeDefined();
		// the dice sound from the card (DiceRoll), so neither way plays a roll here
		expect(ids(beatCues(battle!, 0, 3, true))).toEqual([]);
		expect(ids(beatCues(battle!, 0, 3, false))).toEqual(['briarwood.clash']);
		const found = beats.find((b) => b.kind === 'explored');
		expect(found).toBeDefined();
		expect(beatCues(found!, 0, 3, true)).toEqual([]);
		expect(ids(beatCues(found!, 0, 3, false))).toEqual(['briarwood.find']);
	});

	test('a beat’s events don’t sound twice', () => {
		const ev: Event[] = [
			{ type: 'rolled', dice: [1, 2], attacker: 1, defender: 1 },
			{ type: 'uprising', seat: 1, glade: 2 },
			{ type: 'disgraced', seat: 1, lost: 2 }
		];
		expect(eventCues(ev, 0, 3)).toEqual([]);
		expect(happened(ev, 3, 0).beats).toHaveLength(3);
	});

	test('yours is full volume, others’ quieter and panned; others’ points are silent', () => {
		const [mine] = eventCues([{ type: 'moved', seat: 0, from: 0, to: 1, count: 1 }], 0, 3);
		const [theirs] = eventCues([{ type: 'moved', seat: 2, from: 0, to: 1, count: 1 }], 0, 3);
		expect(mine).toMatchObject({ gain: 1, pan: 0 });
		expect(theirs.gain).toBeLessThan(1);
		expect(theirs.pan).not.toBe(0);
		expect(eventCues([{ type: 'scored', seat: 2, points: 3 }], 0, 3)).toEqual([]);
		expect(ids(eventCues([{ type: 'scored', seat: 0, points: 3 }], 0, 3))).toEqual(['coin']);
	});

	test('the end', () => {
		expect(endCue(1).id).toBe('ui.win');
		expect(endCue(2).id).toBe('ui.lose');
	});
});
