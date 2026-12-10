/**
 * What Marchwall sounds like, from the public events only, so every seat hears the same table
 * (docs/audio.md): its own `marchwall` pack, a sound per beat. Yours is full and centred, others'
 * quieter and panned (`voiceOf`). A follower going home puffs in the `fx` pack, with its effect.
 */
import { outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { Place } from '#lib/engine/marchwall.js';
import type { Beat } from './beats.js';

export const PACK = 'marchwall';

/** The sound a beat makes, as it starts. */
export function beatCue(b: Beat, me: number, seats: number): Cue | null {
	const from = (seat: number) => voiceOf(seat, me, seats);
	switch (b.kind) {
		case 'land':
			return { id: 'marchwall.tile', ...from(b.seat) };
		case 'send':
			return { id: 'marchwall.follower', ...from(b.seat) };
		case 'score':
			if (!b.seats.length) return null;
			return { id: `marchwall.${b.feature}`, ...from(b.seats.includes(me) ? me : b.seats[0]) };
		case 'discard':
			return { id: 'marchwall.discard', ...from(b.seat) };
	}
}

/** The end: a win for anyone ranked first. */
export function endCue(outcome: Place[], me: number): Cue {
	return outcomeCue(outcome.find((p) => p.seat === me)?.rank === 1);
}
