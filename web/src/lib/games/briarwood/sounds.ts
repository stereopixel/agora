/**
 * What Briarwood sounds like, from the public event list only, so every seat hears the same
 * woods. Beats sound as they start (`beatCues`); the rest sounds from the events (`eventCues`),
 * never both. Yours is full volume and centred; others' are quieter and panned. A card that
 * changes hands face down sounds like any other.
 */
import { outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { Event } from '#lib/engine/briarwood.js';
import type { Beat } from './beats.js';

/** Briarwood's own pack (besides the shared `ui` one). */
export const PACK = 'briarwood';

const who = voiceOf;

/**
 * The sound of a beat, as its card appears. With `effects` playing, the effects sound what they
 * show (claws, hits, a chest: `FX[id].sound`) and this leaves it to them. A battle's dice always
 * sound from the card (`DiceRoll`).
 */
export function beatCues(beat: Beat, me: number, seats: number, effects = false): Cue[] {
	switch (beat.kind) {
		case 'battle':
			return effects ? [] : [{ id: 'briarwood.clash', delay: 0.85 }];
		case 'ambush':
			return [{ id: 'briarwood.ambush', ...who(beat.seat, me, seats) }];
		case 'uprising':
			return [{ id: 'briarwood.uprising', ...who(beat.seat, me, seats) }];
		case 'explored':
			return effects ? [] : [{ id: 'briarwood.find', ...who(beat.seat, me, seats) }];
		case 'quest':
			return effects ? [] : [{ id: 'briarwood.find', rate: 1.2, ...who(beat.seat, me, seats) }];
		case 'disgraced':
			return [{ id: 'briarwood.fall', ...who(beat.seat, me, seats) }];
		case 'dominance':
		case 'coalition':
			return [{ id: 'briarwood.decree', rate: 0.85, ...who(beat.seat, me, seats) }];
		case 'regard':
			return [{ id: 'ui.notice' }];
		case 'forfeit':
			return [{ id: 'ui.error' }];
		// these sound from their events (`eventCues`)
		case 'crafted':
		case 'turn':
			return [];
	}
}

/** Cues for new events no beat covers, oldest first (the table throttles a burst). */
export function eventCues(events: Event[], me: number, seats: number): Cue[] {
	const out: Cue[] = [];
	for (const e of events) {
		switch (e.type) {
			case 'moved':
			case 'wandered':
				out.push({ id: 'briarwood.march', ...who(e.seat, me, seats) });
				break;
			case 'placed':
				out.push({ id: e.building ? 'briarwood.build' : 'piece.place', ...who(e.seat, me, seats) });
				break;
			case 'captain':
				out.push({ id: 'piece.place', ...who(e.seat, me, seats) });
				break;
			case 'edict':
			case 'lord':
				out.push({ id: 'briarwood.decree', ...who(e.seat, me, seats) });
				break;
			case 'crafted':
				out.push({ id: 'card.flip', ...who(e.seat, me, seats) });
				break;
			case 'drew':
			case 'took':
				out.push({ id: 'card.deal', ...who(e.seat, me, seats) });
				break;
			case 'supporter':
				out.push({ id: 'card.move', ...who(e.seat, me, seats) });
				break;
			case 'robbed':
				out.push({ id: 'card.move', ...who(e.thief, me, seats) });
				break;
			case 'aided':
				out.push({ id: 'card.move', ...who(e.seat, me, seats) });
				break;
			// only your own points chink: everyone scores all the time
			case 'scored':
				if (e.seat === me && e.points > 0) out.push({ id: 'coin' });
				break;
		}
	}
	return out;
}

/** The end: a win for your seat, else a loss. */
export function endCue(rank: number | undefined): Cue {
	return outcomeCue(rank === 1);
}
