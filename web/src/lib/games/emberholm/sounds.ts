/**
 * What Emberholm sounds like, from public information only (the same events the log and the beats
 * use), so every seat hears the same table. Pure: `useSounds` plays what these return.
 *
 *  - `beatCues` goes with a beat, as it starts (`Happenings`), so sound and animation line up;
 *  - `eventCues` covers events no beat shows (building, the robber, played cards, bonuses, the end).
 *
 * Your own doings are full volume and centred; others' are quieter and sit left or right of you.
 */
import { OTHERS, panFor, type Cue } from '#lib/audio/cue.js';
import type { AshEvent } from '#lib/engine/ashfleet.js';
import type { Event } from '#lib/engine/emberholm.js';
import type { TideEvent } from '#lib/engine/tidewild.js';
import type { Beat } from './events.svelte.js';

/** Emberholm's own pack (besides the shared `ui` one). */
export const PACK = 'emberholm';

const who = (seat: number, me: number, seats: number): Pick<Cue, 'gain' | 'pan'> => ({
	gain: seat === me ? 1 : OTHERS,
	pan: panFor(seat, me, seats)
});

export function beatCues(beat: Beat, me: number, seats: number): Cue[] {
	switch (beat.kind) {
		case 'roll':
			return [{ id: 'dice.roll', ...who(beat.seat, me, seats) }];
		case 'produce': {
			const mine = beat.mine.some((n) => n > 0);
			const others = beat.moves.some((m) => m.seat !== me && m.delta > 0);
			const out: Cue[] = [];
			// goods land once the dice have stopped
			if (mine) out.push({ id: 'card.move', delay: 0.5 });
			else if (others) out.push({ id: 'card.move', gain: OTHERS, delay: 0.5 });
			return out;
		}
		case 'landing':
			return [
				{ id: beat.held ? 'ui.confirm' : beat.losers.includes(me) ? 'ui.lose' : 'ui.notice' }
			];
		case 'pillage':
			return [
				{ id: 'ui.error', gain: beat.seat === me ? 1 : OTHERS, pan: panFor(beat.seat, me, seats) }
			];
		case 'cards': {
			const t = beat.theft;
			if (t) return [{ id: 'card.move', pan: panFor(t.thief, me, seats) }];
			const seat = beat.moves[0]?.seat ?? me;
			return [
				{
					id: beat.from === null && beat.moves.length === 1 ? 'coin' : 'card.deal',
					...who(seat, me, seats)
				}
			];
		}
	}
}

export function eventCues(events: readonly Event[], me: number, seats: number): Cue[] {
	const out: Cue[] = [];
	for (const e of events) {
		switch (e.type) {
			case 'built':
				out.push({
					id: 'piece.place',
					rate: e.piece === 'city' ? 0.8 : e.piece === 'road' ? 1.25 : 1,
					...who(e.seat, me, seats)
				});
				break;
			case 'robber':
				out.push({ id: 'emberholm.robber', ...who(e.seat, me, seats) });
				break;
			case 'played':
				out.push({ id: 'card.flip', ...who(e.seat, me, seats) });
				break;
			case 'bonus':
				if (e.seat !== null) out.push({ id: 'ui.notice', rate: 1.2, ...who(e.seat, me, seats) });
				break;
			case 'won':
				out.push({ id: e.seat === me ? 'ui.win' : 'ui.lose' });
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

/**
 * Ashfleet events no beat shows. The landing, its Shield, a pillage, a progress draw, gifts and
 * takings, and the cistern are beats (`beatCues`); the event die sounds with the roll.
 */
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

/** Tidewild events no beat shows (a vein pick is a beat). */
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
