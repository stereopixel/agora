import { describe, expect, test } from 'bun:test';
import views from '#lib/design/driftwake-views.json';
import type { Event, PublicView } from '#lib/engine/driftwake.js';
import { UI_SOUNDS } from '#lib/audio/ids.js';
import { DRIFTWAKE_SOUNDS } from './sound-ids.js';
import { eventCues } from './sounds.js';

const KNOWN: readonly string[] = [...UI_SOUNDS, ...DRIFTWAKE_SOUNDS];

const all = views as unknown as Record<string, { public: PublicView; me: number }>;

describe('Driftwake sounds', () => {
	test('every cue is a sound of the shared pack or Driftwake’s own', () => {
		for (const v of Object.values(all)) {
			const cues = eventCues(v.public.events, v.me, v.public.seats);
			for (const c of cues) expect(KNOWN).toContain(c.id);
		}
	});

	test('the roll is dice, a played card a card', () => {
		const roll: Event = { type: 'rolled', seat: 1, dice: [2] };
		const play: Event = { type: 'played', seat: 0, face: 0, kind: 'reactor' };
		const [r, p] = eventCues([roll, play], 0, 4);
		expect(r.id).toBe('dice.roll');
		expect(r.gain).toBeLessThan(1);
		expect(p).toEqual({ id: 'card.move', gain: 1, pan: p.pan });
	});

	test('a contract done or failed, a ship part and an objective use the pack', () => {
		const cues = eventCues(
			[
				{ type: 'done', contract: 1, success: true },
				{ type: 'done', contract: 2, success: false },
				{ type: 'installed', seat: 2, shipPart: 3 },
				{ type: 'claimed', seat: 0, objective: 1 }
			],
			0,
			4
		);
		expect(cues.map((c) => c.id)).toEqual([
			'driftwake.done',
			'driftwake.failed',
			'driftwake.install',
			'driftwake.claim'
		]);
	});
});
