/**
 * The table's move planning, pure: which spaces may take the drawn tile and in which turns, what
 * each follower spot on the new tile offers, and the words for features and closings. What is
 * legal comes from the engine's moves; the UI never decides a rule itself.
 */
import {
	pieceKey,
	samePiece,
	type Action,
	type Closing,
	type Feature,
	type FeatureKind,
	type Piece,
	type PublicView
} from '#lib/engine/marchwall.js';
import { piecesOf, pieceName } from './geometry.js';

export const cellKey = (x: number, y: number) => `${x},${y}`;

/** Every space the drawn tile may take, with the turns that fit there (R4.1, R4.3). */
export function placeOptions(legal: Action[]): Map<string, number[]> {
	const out = new Map<string, number[]>();
	for (const a of legal) {
		if (a.kind !== 'place') continue;
		const k = cellKey(a.x, a.y);
		out.set(k, [...(out.get(k) ?? []), a.rot]);
	}
	return out;
}

/** The next legal turn for a space: the first after `current` among `rots`, wrapping. */
export function nextRot(rots: number[], current: number | null): number {
	if (current === null || !rots.includes(current)) return rots[0];
	return rots[(rots.indexOf(current) + 1) % rots.length];
}

/** The turn nearest `want` that fits a space: `want` if legal, else the next turn clockwise. */
export function fitRot(rots: number[], want: number): number {
	for (let k = 0; k < 4; k++) if (rots.includes((want + k) % 4)) return (want + k) % 4;
	return rots[0];
}

/** What you owe the table now: place the drawn tile, deploy or skip (R3.1), or nothing. */
export function myMove(legal: Action[]): 'place' | 'deploy' | null {
	if (legal.some((a) => a.kind === 'place')) return 'place';
	if (legal.some((a) => a.kind === 'deploy' || a.kind === 'skip')) return 'deploy';
	return null;
}

/** What placing at `(x, y)` turned `rot` would close. */
export function closingsAt(pub: Pick<PublicView, 'previews'>, x: number, y: number, rot: number) {
	return pub.previews.find((p) => p.x === x && p.y === y && p.rot === rot)?.closes ?? [];
}

/** The feature a piece of a board tile belongs to. */
export function featureAt(features: Feature[], tile: number, piece: Piece): Feature | null {
	const key = pieceKey(piece);
	return (
		features.find((f) => f.members.some((m) => m.tile === tile && pieceKey(m.piece) === key)) ??
		null
	);
}

export interface Choice {
	piece: Piece;
	feature: Feature;
	/** The engine offers it. */
	open: boolean;
}

/** Every spot on the tile just placed: the ones you may take, and the ones already held. */
export function deployChoices(pub: PublicView, legal: Action[]): Choice[] {
	if (pub.placed === null) return [];
	const idx = pub.placed;
	const offered = legal.flatMap((a) => (a.kind === 'deploy' ? [a.piece] : []));
	return piecesOf(pub.board[idx].tile, pub.farmers).flatMap((piece) => {
		const feature = featureAt(pub.features, idx, piece);
		if (!feature) return [];
		return [{ piece, feature, open: offered.some((p) => samePiece(p, piece)) }];
	});
}

export const KIND_NAME: Record<FeatureKind, string> = {
	town: 'town',
	road: 'road',
	priory: 'priory',
	field: 'field'
};

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A feature in a line: its size, how near it is to closing and what it is worth. */
export function featureLine(f: Feature): string {
	const name = KIND_NAME[f.kind][0].toUpperCase() + KIND_NAME[f.kind].slice(1);
	if (f.kind === 'field') {
		return `${name} over ${plural(f.tiles, 'tile')}: ${f.points} so far, 3 per finished town beside it. A herder stays to the end.`;
	}
	if (f.gaps === 0) return `${name} of ${plural(f.tiles, 'tile')}: closes now for ${f.points}.`;
	if (f.kind === 'priory') {
		return `${name}: ${plural(f.gaps, 'space')} round it still empty; 9 when full, ${f.points} now.`;
	}
	return `${name} of ${plural(f.tiles, 'tile')}, ${plural(f.gaps, 'open end')}: ${f.points} if it stays unfinished.`;
}

/** Why a spot on the new tile can't be taken. */
export function blockedLine(
	f: Feature,
	supply: number,
	me: number,
	who: (seat: number) => string
): string {
	if (f.holders.length) {
		const names = [...new Set(f.holders)].map((s) => (s === me ? 'you' : who(s))).join(' and ');
		return `This ${KIND_NAME[f.kind]} is already held by ${names}.`;
	}
	return supply === 0 ? 'You have no followers left to send.' : 'You can’t send a follower here.';
}

export interface Verdict {
	headline: string;
	hint: string;
	/** What it pays you at once. */
	gain: number;
}

/** What the drafted placement closes, from your side. Null when it closes nothing. */
export function closingVerdict(
	closes: Closing[],
	me: number,
	who: (seat: number) => string
): Verdict | null {
	if (!closes.length) return null;
	const gain = closes.filter((c) => c.seats.includes(me)).reduce((n, c) => n + c.points, 0);
	const lines = closes.map((c) => {
		const what = `${KIND_NAME[c.kind]} of ${plural(c.tiles, 'tile')}`;
		if (c.seats.includes(me)) return `Your ${what} closes: +${c.points}.`;
		if (!c.seats.length) return `A free ${what} closes: send a follower to score ${c.points}.`;
		return `${c.seats.map(who).join(' and ')} scores ${c.points} for a ${what}.`;
	});
	const free = closes.find((c) => !c.seats.length);
	const headline = gain
		? `You score +${gain}`
		: free
			? `Closes a ${KIND_NAME[free.kind]}`
			: 'Closes for others';
	return { headline, hint: lines.join(' '), gain };
}

/** The send button: the role, and what it takes at once. */
export function sendLabel(choice: Choice, me: number): string {
	const f = choice.feature;
	const closes = f.kind !== 'field' && f.gaps === 0;
	const mine = closes && (f.holders.length === 0 || f.holders.includes(me));
	return `Send ${pieceName(choice.piece)}${mine ? ` · +${f.points}` : ''}`;
}
