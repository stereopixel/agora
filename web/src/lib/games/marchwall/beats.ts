/**
 * What just happened, as beats (`games/beats.ts`): a tile or a follower landing, points floating
 * up from the feature that scored, a tile going back in the box. Decoration only; the log is the
 * record and nothing waits on a beat. Pure.
 */
import {
	pieceKey,
	samePiece,
	type Event,
	type FeatureKind,
	type Follower,
	type Member,
	type Piece,
	type PublicView
} from '#lib/engine/marchwall.js';
import { boardSpot, type Pt } from './geometry.js';

export type Beat =
	| { kind: 'land'; seat: number; x: number; y: number }
	| {
			kind: 'send';
			seat: number;
			tile: number;
			piece: Piece;
			/** It scores and goes home in the beat after, so it is not on the board to be seen. */
			stays: boolean;
	  }
	| {
			kind: 'score';
			feature: FeatureKind;
			seats: number[];
			points: number;
			members: Member[];
			returned: Follower[];
			last: boolean;
	  }
	| { kind: 'discard'; seat: number; tile: number };

/** Whether the end-of-game count is among these, still to be shown (R10). */
export const countsDown = (list: Beat[]) => list.filter((b) => b.kind === 'score' && b.last).length;

/** How long a beat stays, in ms: long enough to see which piece, and who gets what, and no longer, so
 * a turn's scoring follows its tile and follower without a wait. */
export function hold(b: Beat): number {
	switch (b.kind) {
		case 'land':
			return 650;
		case 'send':
			return 750;
		case 'score':
			return 1300 + SEAT_STEP * b.seats.length;
		case 'discard':
			return 2000;
	}
}

/** One scoring seat's turn within a scoring beat: its followers, then its points. */
export const SEAT_STEP = 700;

/**
 * When a scoring beat's followers lift off for home: after every scoring seat has had its turn.
 * The one clock for the board's floats (`Floats`) and the smoke they leave in (`fxFor`).
 */
export const liftAt = (seats: number) => SEAT_STEP * seats + 200;

/** At most this many spots of a scored feature burst. */
const BURSTS = 4;

/** How many spots of a scored feature burst: one per tile it lies on, at most `BURSTS`. */
export const burstCount = (members: Member[]) =>
	Math.min(BURSTS, new Set(members.map((m) => m.tile)).size);

/**
 * Where a scored feature bursts (`burstCount` of them): on its own pieces, one a tile, the one
 * nearest its middle first, then each the farthest from those already chosen, so they spread over
 * the feature instead of bunching in a corner.
 */
export function burstSpots(board: PublicView['board'], members: Member[]): Pt[] {
	const per = new Map<number, Pt>();
	for (const m of members)
		if (board[m.tile] && !per.has(m.tile)) per.set(m.tile, boardSpot(board[m.tile], m.piece));
	const left = [...per.values()];
	if (!left.length) return [];
	const mx = left.reduce((n, p) => n + p[0], 0) / left.length;
	const my = left.reduce((n, p) => n + p[1], 0) / left.length;
	const mid = left.reduce(
		(best, p, j) =>
			Math.hypot(p[0] - mx, p[1] - my) < Math.hypot(left[best][0] - mx, left[best][1] - my)
				? j
				: best,
		0
	);
	const out: Pt[] = left.splice(mid, 1);
	const n = burstCount(members);
	while (out.length < n && left.length) {
		const gap = (p: Pt) => Math.min(...out.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));
		const i = left.reduce((best, p, j) => (gap(p) > gap(left[best]) ? j : best), 0);
		out.push(...left.splice(i, 1));
	}
	return out;
}

/** Beats that must be played whole and in order: the end-of-game count. */
export const paced = (b: Beat) => b.kind === 'score' && b.last;

function beatOf(e: Event, next?: Event): Beat | null {
	switch (e.kind) {
		case 'placed':
			return { kind: 'land', seat: e.seat, x: e.x, y: e.y };
		case 'deployed':
			return {
				kind: 'send',
				seat: e.seat,
				tile: e.tile,
				piece: e.piece,
				stays: !(
					next?.kind === 'scored' &&
					next.returned.some((f) => f.tile === e.tile && samePiece(f.piece, e.piece))
				)
			};
		case 'scored':
			return {
				kind: 'score',
				feature: e.feature,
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

export const beats = (events: Event[]): Beat[] =>
	events.flatMap((e, i) => beatOf(e, events[i + 1]) ?? []);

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

/** What a follower left on the board earned when the game ended. */
export interface Earned {
	points: number;
	/** Its seat took the feature (a tie counts); false when someone else had more or it was worth nothing. */
	won: boolean;
	kind: Extract<Event, { kind: 'scored' }>['feature'];
	/** The feature it stood on, for lighting it up. */
	members: Member[];
}

/** The key a follower is known by: its tile and piece. */
export const followerKey = (f: { tile: number; piece: Piece }) => `${f.tile}:${pieceKey(f.piece)}`;

/**
 * For each follower still standing, what the final count (R10) gave it, from the final `scored`
 * events. A follower on a feature that paid nobody (a field beside no finished town) earned 0.
 * Followers sent home during play are not on the board, so they are not here.
 */
export function finalPoints(events: Event[], followers: Follower[]): Map<string, Earned> {
	const last = events.filter((e) => e.kind === 'scored' && e.last);
	const out = new Map<string, Earned>();
	for (const f of followers) {
		const e = last.find(
			(s) =>
				s.kind === 'scored' &&
				s.members.some((m) => m.tile === f.tile && samePiece(m.piece, f.piece))
		);
		out.set(
			followerKey(f),
			e && e.kind === 'scored'
				? {
						points: e.seats.includes(f.seat) ? e.points : 0,
						won: e.seats.includes(f.seat),
						kind: e.feature,
						members: e.members
					}
				: { points: 0, won: false, kind: 'field', members: [{ tile: f.tile, piece: f.piece }] }
		);
	}
	return out;
}
