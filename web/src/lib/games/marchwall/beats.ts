/**
 * What just happened, as beats (`games/beats.ts`): a tile or a follower landing, points floating
 * up from the feature that scored, a tile going back in the box. Decoration only; the log is the
 * record and nothing waits on a beat. Pure.
 */
import type { Event, Follower, Member, PublicView } from '#lib/engine/marchwall.js';
import { boardSpot, type Pt } from './geometry.js';

export type Beat =
	| { kind: 'land'; seat: number; x: number; y: number }
	| { kind: 'send'; seat: number; tile: number }
	| {
			kind: 'score';
			seats: number[];
			points: number;
			members: Member[];
			returned: Follower[];
			last: boolean;
	  }
	| { kind: 'discard'; seat: number; tile: number };

/** Whether the end-of-game count is among these, still to be shown (R10). */
export const countsDown = (list: Beat[]) => list.filter((b) => b.kind === 'score' && b.last).length;

export const TIMING: Record<Beat['kind'], number> = {
	land: 650,
	send: 500,
	score: 1700,
	discard: 2400
};

export function beatOf(e: Event): Beat | null {
	switch (e.kind) {
		case 'placed':
			return { kind: 'land', seat: e.seat, x: e.x, y: e.y };
		case 'deployed':
			return { kind: 'send', seat: e.seat, tile: e.tile };
		case 'scored':
			return {
				kind: 'score',
				seats: e.seats,
				points: e.points,
				members: e.members,
				returned: e.returned,
				last: e.last
			};
		case 'discarded':
			return { kind: 'discard', seat: e.seat, tile: e.tile };
		default:
			return null;
	}
}

export const beats = (events: Event[]): Beat[] => events.flatMap((e) => beatOf(e) ?? []);

/** Where a scoring's points float from: the middle of its segments' spots. */
export function anchor(board: PublicView['board'], members: Member[]): Pt {
	const spots = members.map((m) => boardSpot(board[m.tile], m.piece));
	const x = spots.reduce((n, p) => n + p[0], 0) / spots.length;
	const y = spots.reduce((n, p) => n + p[1], 0) / spots.length;
	// the spot nearest the middle, so the number sits on the feature even when it curls
	return spots.reduce((a, b) =>
		Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a
	);
}
