/**
 * What Driftwake sounds like, from the public event list only, so every seat hears the same
 * table: dice for the hazard roll, cards played and drawn, coins for pay, a chime for a claimed
 * objective. Yours is full volume and centred; others' are quieter and panned.
 */
import { OTHERS, panFor, type Cue } from '#lib/audio/cue.js';
import type { Event } from '#lib/engine/driftwake.js';

/** Driftwake's own pack (`sound-ids.ts`). */
export const PACK = 'driftwake';

/** Cues for new events, oldest first (the table throttles a burst). */
export function eventCues(events: Event[], me: number, seats: number): Cue[] {
	const out: Cue[] = [];
	const who = (seat: number) => ({
		gain: seat === me ? 1 : OTHERS,
		pan: panFor(seat, me, seats)
	});
	for (const e of events) {
		switch (e.type) {
			case 'rolled':
				out.push({ id: 'dice.roll', ...who(e.seat) });
				break;
			case 'played':
			case 'hired':
				out.push({ id: 'card.move', ...who(e.seat) });
				break;
			case 'drew':
				out.push({ id: 'card.deal', ...who(e.seat) });
				break;
			case 'swappedContract':
				out.push({ id: 'card.flip', ...who(e.seat) });
				break;
			case 'launched':
				out.push({ id: 'driftwake.launch' });
				break;
			case 'done':
				out.push({ id: e.success ? 'driftwake.done' : 'driftwake.failed' });
				break;
			case 'paid':
				if (e.prestige || e.credits) out.push({ id: 'coin', ...who(e.seat) });
				break;
			case 'installed':
				out.push({ id: 'driftwake.install', ...who(e.seat) });
				break;
			case 'bought':
				// A ship part bought is also installed (that sounds); a crew card joins the deck.
				if (e.crew !== null) out.push({ id: 'card.move', ...who(e.seat) });
				break;
			case 'claimed':
				out.push({ id: 'driftwake.claim', ...who(e.seat) });
				break;
		}
	}
	return out;
}

/** The end: first place wins. */
export function endCue(rank: number | undefined): Cue {
	return { id: rank === 1 ? 'ui.win' : 'ui.lose' };
}
