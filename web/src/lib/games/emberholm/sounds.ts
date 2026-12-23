/**
 * What Emberholm's events sound like, from public information only, so every seat hears the same
 * table. Pure: the story plays each at its own moment (`story.ts`), which also has the sounds of
 * what moves (the dice, goods landing up a scale, a theft, a trade).
 *
 * Your own doings are full volume and centred; others' are quieter and sit left or right of you.
 */
import { voiceOf, type Cue } from '#lib/audio/cue.js';
import type { AshEvent } from '#lib/engine/ashfleet.js';
import type { Event } from '#lib/engine/emberholm.js';
import type { TideEvent } from '#lib/engine/tidewild.js';

/** Emberholm's own pack (besides the shared `ui` one). */
export const PACK = 'emberholm';

const who = voiceOf;

export function eventCues(events: readonly Event[], me: number, seats: number): Cue[] {
	const out: Cue[] = [];
	for (const e of events) {
		switch (e.type) {
			case 'built':
				out.push({ id: `emberholm.${e.piece}`, ...who(e.seat, me, seats) });
				break;
			case 'robber':
				out.push({ id: 'emberholm.robber', ...who(e.seat, me, seats) });
				break;
			case 'played':
				out.push({ id: 'emberholm.card', ...who(e.seat, me, seats) });
				break;
			case 'bonus':
				if (e.seat !== null) out.push({ id: 'emberholm.honour', ...who(e.seat, me, seats) });
				break;
			case 'ash':
				out.push(...ashCues(e.event, me, seats));
				break;
			case 'tide':
				out.push(...tideCues(e.event, me, seats));
				break;
		}
	}
	return out;
}

/** Ashfleet's. What moves cards, the landing and a pillage have the story's own sounds. */
function ashCues(e: AshEvent, me: number, seats: number): Cue[] {
	const by = (seat: number) => who(seat, me, seats);
	switch (e.type) {
		case 'fleet':
			// louder as it nears the island
			return [{ id: 'emberholm.fleet', gain: 0.5 + 0.1 * Math.min(e.step, 5) }];
		case 'palisade':
			return [{ id: 'emberholm.palisade', ...by(e.seat) }];
		case 'raised':
		case 'activated':
		case 'moved':
			return [{ id: 'emberholm.guard', ...by(e.seat) }];
		case 'promoted':
			return [{ id: 'emberholm.guard', rate: 1.25, ...by(e.seat) }];
		case 'displaced':
		case 'removed':
			return [{ id: 'emberholm.guard', rate: 0.7, ...by(e.seat) }];
		case 'improved':
			return [{ id: 'emberholm.improve', ...by(e.seat) }];
		case 'metropolis':
			return [{ id: 'emberholm.metropolis', ...by(e.seat) }];
		case 'point':
			return [{ id: 'ui.notice', rate: 1.2, ...by(e.seat) }];
		case 'used':
		case 'dropped':
			return [{ id: 'emberholm.card', ...by(e.seat) }];
		case 'swapped':
			return [{ id: 'card.move' }];
		case 'factor':
			return [{ id: 'coin', ...by(e.seat) }];
		default:
			return [];
	}
}

/** Tidewild's. */
function tideCues(e: TideEvent, me: number, seats: number): Cue[] {
	const by = (seat: number) => who(seat, me, seats);
	switch (e.type) {
		case 'ship':
			return [{ id: 'emberholm.ship', ...by(e.seat) }];
		case 'moved':
			return [{ id: 'emberholm.ship', rate: 1.2, ...by(e.seat) }];
		case 'corsair':
			return [{ id: 'emberholm.corsair', ...by(e.seat) }];
		case 'revealed':
			return [{ id: 'emberholm.reveal' }];
		case 'landfall':
			return [{ id: 'emberholm.landfall', ...by(e.seat) }];
		case 'cloth':
			return [{ id: 'emberholm.cloth', ...by(e.seat) }];
		case 'rescued':
			return [{ id: 'ui.notice', ...by(e.seat) }];
		case 'stage':
			return [{ id: 'emberholm.stage', ...by(e.seat) }];
		case 'raided':
			return [{ id: 'emberholm.raid', ...by(e.seat) }];
		default:
			return [];
	}
}
