/**
 * What Dustreach sounds like, from the public event list only, so every seat hears the same
 * table. It uses the shared `ui` pack: a card turning, a Sleeper stepping, coins for a slain one.
 * Yours is full volume and centred; others' are quieter and panned.
 */
import { OTHERS, panFor, type Cue } from '#lib/audio/cue.js';
import type { Event } from '#lib/engine/dustreach.js';

/** Cues for new events, oldest first (the table throttles a burst). */
export function eventCues(events: Event[], me: number, seats: number): Cue[] {
	const out: Cue[] = [];
	for (const e of events) {
		switch (e.type) {
			case 'flipped':
				out.push({ id: 'card.flip' });
				break;
			case 'moved':
				out.push({ id: 'card.move', gain: OTHERS });
				break;
			case 'blighted':
				out.push({ id: 'ui.notice' });
				break;
			case 'activated':
				if (e.revelation !== null) out.push({ id: 'ui.notice', gain: OTHERS });
				break;
			case 'claimed':
				out.push({
					id: 'coin',
					gain: e.seat === me ? 1 : OTHERS,
					pan: panFor(e.seat, me, seats)
				});
				break;
			case 'portLost':
				out.push({ id: 'ui.lose' });
				break;
		}
	}
	return out;
}

/** The end: a win for a seat the Sleepers did not beat, else a loss. */
export function endCue(rank: number | undefined, sleepersWin: boolean): Cue {
	return { id: !sleepersWin && rank === 1 ? 'ui.win' : 'ui.lose' };
}
