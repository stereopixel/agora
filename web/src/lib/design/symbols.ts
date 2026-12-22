/**
 * One symbol per thing (docs/ui-standard.md, "One symbol per thing"). Each game names its objects
 * once, in its own `games/<g>/symbols.ts`, and everything that shows one (mats, news, flights,
 * offers, the board's pieces) reads it from there: a lot is the same flag on the board, on a mat
 * and in a news pill. `clashes` finds two objects drawn alike; `games/symbols.test.ts` runs it on
 * every game's set and checks no game draws a symbol anywhere else.
 */
import type { Glyph } from './table/mat.js';

/** One object of a game, as it is drawn everywhere. */
export interface GameSymbol {
	/** What it is called, singular and plural ("lot", "lots"). */
	name: readonly [string, string];
	/**
	 * The vector form, for small sizes (news pills, flights) and stats without a painting: a
	 * drawing of the painted picture, on a 24-unit grid, stroked unless `fill`.
	 */
	glyph: Glyph;
	/** The painted picture's sprite id in the game's art set, when it has one. */
	art?: string;
}

/** A game's symbols: its objects by key, and where their paintings come from. */
export interface SymbolSet<K extends string = string> {
	/** The art set's file for a sprite, in a seat's colour where it has one. */
	href?: (id: string, seat: number | null) => string;
	of: Readonly<Record<K, GameSymbol>>;
}

/** Typed identity: keeps a set's keys and sprite ids exact (`QS.of.lot.art` is `'flag'`). */
export const symbolSet = <const S extends SymbolSet>(set: S): S => set;

/** `key`'s painted picture in `seat`'s colour, or undefined when it has none. */
export function pic<K extends string>(set: SymbolSet<K>, key: K, seat: number | null = null) {
	const art = set.of[key].art;
	return art && set.href ? set.href(art, seat) : undefined;
}

/** "1 lot", "3 lots". */
export function noun<K extends string>(set: SymbolSet<K>, key: K, n: number): string {
	const [one, many] = set.of[key].name;
	return `${n} ${Math.abs(n) === 1 ? one : many}`;
}

/** Every pair of objects drawn alike (same glyph path or same painting), as "a and b: why". */
export function clashes(set: SymbolSet): string[] {
	const found: string[] = [];
	const entries = Object.entries(set.of);
	entries.forEach(([a, x], i) => {
		for (const [b, y] of entries.slice(i + 1)) {
			if (x.glyph.d === y.glyph.d) found.push(`${a} and ${b}: the same glyph`);
			if (x.art && x.art === y.art) found.push(`${a} and ${b}: the same painting (${x.art})`);
			if (x.name[0] === y.name[0]) found.push(`${a} and ${b}: the same name`);
		}
	});
	return found;
}
