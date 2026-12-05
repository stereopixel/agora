/**
 * What Marchwall sounds like, from the public events only, so every seat hears the same table.
 * It uses the shared `ui` pack. Yours is full volume and centred; others' are quieter and panned.
 */
import { OTHERS, panFor, type Cue } from '#lib/audio/cue.js';
import type { Place } from '#lib/engine/marchwall.js';
import type { Beat } from './beats.js';

/** The sound a beat makes, as it starts. */
export function beatCue(b: Beat, me: number, seats: number): Cue | null {
	const from = (seat: number) =>
		seat === me ? {} : { gain: OTHERS, pan: panFor(seat, me, seats) };
	switch (b.kind) {
		case 'land':
			return { id: 'card.move', ...from(b.seat) };
		case 'send':
			return { id: 'piece.place', ...from(b.seat) };
		case 'score':
			if (!b.seats.length) return null;
			return { id: 'coin', ...from(b.seats.includes(me) ? me : b.seats[0]) };
		case 'discard':
			return { id: 'ui.notice' };
	}
}

/** The end: a win for anyone ranked first. */
export function endCue(outcome: Place[], me: number): Cue {
	return { id: outcome.find((p) => p.seat === me)?.rank === 1 ? 'ui.win' : 'ui.lose' };
}
