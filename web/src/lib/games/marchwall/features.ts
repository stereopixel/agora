/**
 * Features in words and on the map: what one is called, how big and how near finished it is, who
 * holds it, and which one lies under a point of the map. Pure.
 */
import {
	LAYOUTS,
	samePiece,
	type Feature,
	type FeatureKind,
	type Member,
	type Piece,
	type Placed
} from '#lib/engine/marchwall.js';
import { boardSpot, FRAME, shapeOf, turnPoint, type Pt } from './geometry.js';

export const KIND_NAME: Record<FeatureKind, string> = {
	town: 'town',
	road: 'road',
	priory: 'priory',
	field: 'field'
};
export const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Its size and what it still lacks: "3 tiles, 2 open". */
export function sizeLine(f: Feature): string {
	if (f.kind === 'field') return `${plural(f.points / 3, 'finished town')} beside it`;
	if (f.kind === 'priory')
		return f.gaps ? `${plural(f.gaps, 'space')} round it empty` : 'surrounded';
	return `${plural(f.tiles, 'tile')}, ${f.gaps ? `${f.gaps} open` : 'finished'}`;
}

/** How many followers each seat has on it, most first. */
export function count(holders: readonly number[]): { seat: number; n: number }[] {
	const seats = [...new Set(holders)];
	return seats
		.map((seat) => ({ seat, n: holders.filter((h) => h === seat).length }))
		.sort((a, b) => b.n - a.n || a.seat - b.seat);
}

/** The seats that would score it: the most followers, ties included (R6.5). */
export function leaders(holders: readonly number[]): number[] {
	const c = count(holders);
	return c.filter((x) => x.n === c[0].n).map((x) => x.seat);
}

/** "Ada and you", for the middle of a sentence (`capital` starts one). */
export const names = (seats: readonly number[], who: (seat: number) => string) => {
	const n = seats.map(who).map((x) => (x === 'You' ? 'you' : x));
	return n.length < 2 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`;
};

/** "Ada holds it, 2 followers to your 1"; "No one holds it". */
export function heldLine(holders: readonly number[], me: number, who: (s: number) => string) {
	if (!holders.length) return 'No one holds it';
	const c = count(holders);
	const top = leaders(holders);
	const rest = c.filter((x) => !top.includes(x.seat));
	const lead =
		top.length > 1
			? `${capital(names(top, who))} share it`
			: `${top[0] === me ? 'You hold' : `${who(top[0])} holds`} it`;
	return rest.length
		? `${lead}, ${c[0].n} followers to ${rest.map((x) => `${x.seat === me ? 'your' : `${who(x.seat)}’s`} ${x.n}`).join(', ')}`
		: lead;
}

/** The spot of a feature nearest its middle, so words sit on it even when it curls. */
export function middleOf(board: readonly Placed[], members: readonly Member[]): Pt {
	const spots = members.map((m) => boardSpot(board[m.tile], m.piece));
	const x = spots.reduce((n, p) => n + p[0], 0) / spots.length;
	const y = spots.reduce((n, p) => n + p[1], 0) / spots.length;
	return spots.reduce((a, b) =>
		Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a
	);
}

export const sameFeature = (a: Feature | null, b: Feature | null) =>
	!!a &&
	!!b &&
	a.kind === b.kind &&
	a.members[0].tile === b.members[0].tile &&
	samePiece(a.members[0].piece, b.members[0].piece);

function inside([x, y]: Pt, ring: readonly number[][]): boolean {
	let hit = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [ax, ay] = ring[i];
		const [bx, by] = ring[j];
		if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
	}
	return hit;
}

function toLine([x, y]: Pt, line: readonly number[][]): number {
	let best = Infinity;
	for (let i = 1; i < line.length; i++) {
		const [ax, ay] = line[i - 1];
		const dx = line[i][0] - ax;
		const dy = line[i][1] - ay;
		const len = dx * dx + dy * dy;
		const t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
		best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
	}
	return best;
}

/** How near a road a tap counts as on it (board units). */
const ON_ROAD = 9;
const ON_PRIORY = 22;

/** The part of a tile under a point of its own turned frame. */
export function pieceAt(layout: number, rot: number, at: Pt): Piece | null {
	const p = turnPoint(at, 4 - rot);
	const s = shapeOf(layout);
	if (LAYOUTS[layout].priory && Math.hypot(p[0] - 50, p[1] - 49) < ON_PRIORY) return 'priory';
	const road = s.roads.findIndex((r) => toLine(p, r) < ON_ROAD);
	if (road >= 0) return { road };
	const town = s.towns.findIndex((t) => inside(p, t));
	if (town >= 0) return { town };
	const meadow = s.fields.findIndex((rings) => rings.filter((r) => inside(p, r)).length % 2 === 1);
	return meadow >= 0 ? { meadow } : null;
}

export const hasMember = (f: Pick<Feature, 'members'>, m: { tile: number; piece: Piece }) =>
	f.members.some((x) => x.tile === m.tile && samePiece(x.piece, m.piece));

/** The feature under a point of the map (board units); null off the tiles. */
export function featureAt(
	features: readonly Feature[],
	board: readonly Placed[],
	[x, y]: Pt
): Feature | null {
	const cx = Math.floor(x / FRAME);
	const cy = Math.floor(y / FRAME);
	const tile = board.findIndex((t) => t.x === cx && t.y === cy);
	if (tile < 0) return null;
	const piece = pieceAt(board[tile].tile, board[tile].rot, [x - cx * FRAME, y - cy * FRAME]);
	return (piece && features.find((f) => hasMember(f, { tile, piece }))) ?? null;
}

/** The features a seat has followers on, the most points first. */
export function claimsOf(features: readonly Feature[], seat: number): Feature[] {
	return features
		.filter((f) => f.holders.includes(seat))
		.sort((a, b) => b.points - a.points || b.tiles - a.tiles);
}
