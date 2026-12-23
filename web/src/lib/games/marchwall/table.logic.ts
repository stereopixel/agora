/**
 * The table's move planning, pure: which spaces may take the drawn tile and in which turns, what
 * each follower spot on it offers, and the words for both. What is legal comes from the engine's
 * moves; the UI never decides a rule itself.
 */
import {
	LAYOUTS,
	type Action,
	type Closing,
	type Feature,
	type Piece,
	type Preview
} from '#lib/engine/marchwall.js';
import { capital, count, KIND_NAME, names, plural, sizeLine } from './features.js';
import { pieceName } from './geometry.js';

export const cellKey = (x: number, y: number) => `${x},${y}`;

/** Every space the drawn tile may take, with the turns that fit there (R4.1, R4.3). */
export function placeOptions(legal: Action[]): Map<string, number[]> {
	const out = new Map<string, number[]>();
	for (const a of legal) {
		const k = cellKey(a.x, a.y);
		const rots = out.get(k) ?? [];
		if (!rots.includes(a.rot)) out.set(k, [...rots, a.rot]);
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

/** What placing at `(x, y)` turned `rot` would close. */
export function closingsAt(previews: Preview[], x: number, y: number, rot: number) {
	return previews.find((p) => p.x === x && p.y === y && p.rot === rot)?.closes ?? [];
}

export interface Choice {
	piece: Piece;
	feature: Feature;
	/** The engine offers it. */
	open: boolean;
}

/** Every spot on the drafted tile: the ones you may take, and the ones already held. */
export function spotChoices(
	previews: Preview[],
	at: { x: number; y: number; rot: number }
): Choice[] {
	const preview = previews.find((p) => p.x === at.x && p.y === at.y && p.rot === at.rot);
	return (preview?.spots ?? []).map((s) => ({ piece: s.piece, feature: s.feature, open: s.open }));
}

const SIDES = ['north', 'east', 'south', 'west'];

/** The sides of the board a segment runs to once its tile is turned: "north and east". */
export function sidesLine(layout: number, rot: number, piece: Piece): string | null {
	if (piece === 'priory' || 'meadow' in piece) return null;
	const mask =
		'town' in piece ? LAYOUTS[layout].towns[piece.town] : LAYOUTS[layout].roads[piece.road];
	const sides = SIDES.filter((_, d) => mask & (1 << ((d - rot + 4) % 4)));
	return sides.length === 4 ? 'on every side' : sides.length ? sides.join(' and ') : null;
}

/** One spot as a row to pick: what stands there, on what, and what it takes at once. */
export interface ChoiceRow {
	/** "Knight". */
	title: string;
	/** Which of several alike ("east"). */
	where: string | null;
	/** The feature ("Town, 3 tiles, 2 open"), or who has it. */
	line: string;
	/** Points at once, when the feature is finished by this tile. */
	now: number;
}

export function choiceRow(
	c: Choice,
	all: readonly Choice[],
	at: { layout: number; rot: number },
	o: { supply: number; who: (seat: number) => string }
): ChoiceRow {
	const f = c.feature;
	const alike = all.filter((x) => x.feature.kind === f.kind).length > 1;
	return {
		title: capital(pieceName(c.piece)),
		where: alike ? sidesLine(at.layout, at.rot, c.piece) : null,
		line: c.open
			? f.kind === 'field'
				? `${plural(f.points / 3, 'town')} so far`
				: sizeLine(f)
			: f.holders.length
				? `Held by ${names(
						count(f.holders).map((h) => h.seat),
						o.who
					)}`
				: o.supply
					? 'Not open'
					: 'No followers left',
		now: c.open && f.kind !== 'field' && !f.gaps ? f.points : 0
	};
}

/** What a feature is worth to whoever sends a follower, in a sentence for the bar. */
export function featureLine(f: Feature): string {
	const name = capital(KIND_NAME[f.kind]);
	if (f.kind === 'field')
		return `It stays to the end: 3 points for each finished town beside its field, ${f.points} so far.`;
	if (!f.gaps) return `This ${KIND_NAME[f.kind]} is finished: it pays ${f.points} at once.`;
	if (f.kind === 'priory')
		return `${plural(f.gaps, 'space')} round it still empty. Full it pays 9; now ${f.points}.`;
	return `${name} of ${plural(f.tiles, 'tile')} with ${plural(f.gaps, 'open end')}: ${f.points} if never finished.`;
}

export interface Verdict {
	headline: string;
	hint: string;
	/** What it pays you at once. */
	gain: number;
}

/** What the drafted placement finishes, from your side. Null when it finishes nothing. */
export function closingVerdict(
	closes: Closing[],
	me: number,
	who: (seat: number) => string
): Verdict | null {
	if (!closes.length) return null;
	const gain = closes.filter((c) => c.seats.includes(me)).reduce((n, c) => n + c.points, 0);
	const lines = closes.map((c) => {
		const what = KIND_NAME[c.kind];
		if (c.seats.includes(me)) return `It finishes your ${what}.`;
		if (!c.seats.length)
			return `It finishes a ${what} no one holds: send a follower to take ${c.points}.`;
		return `It finishes a ${what}: ${names(c.seats, who)} ${c.seats.length > 1 ? 'score' : 'scores'} ${c.points}.`;
	});
	const free = closes.find((c) => !c.seats.length);
	const headline = gain
		? `You score ${gain} here`
		: free
			? `Finishes a ${KIND_NAME[free.kind]}`
			: 'Finishes a feature for others';
	return { headline, hint: lines.join(' '), gain };
}

/** Everything the turn pays at once: what the tile finishes for you, and what the follower takes. */
export const gainOf = (verdict: Verdict | null, choice: Choice | null) =>
	(verdict?.gain ?? 0) +
	(choice?.open && choice.feature.kind !== 'field' && !choice.feature.gaps
		? choice.feature.points
		: 0);
