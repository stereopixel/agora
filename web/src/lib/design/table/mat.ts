/**
 * What a player's mat shows, the same shape for you and for everyone else, so "theirs" reads like
 * "yours". Each game builds one per seat from its public view (`games/<g>/mat.ts`).
 */
import type { Change } from './ChangePip.svelte';
import type { IconName } from '../Icon.svelte';

/** A small drawing for a stat: an SVG path in its own view box (a settlement, a road). */
export interface Glyph {
	d: string;
	viewBox: string;
	/** Filled in the seat's colour (pieces) rather than stroked. */
	fill?: boolean;
}

export interface MatStat {
	id: string;
	/** Read out and shown on hover: "Settlements built". */
	label: string;
	value: number | string;
	/** Out of this many ("3 / 5 settlements"). */
	max?: number;
	/** Painted icon URL matching the board's own artwork (takes precedence over `glyph`/`icon`). */
	pic?: string;
	glyph?: Glyph;
	icon?: IconName;
	/** What it means and why it matters, shown when it's asked about (else `label`). */
	explain?: string;
	/** It just changed: for a moment the change takes the value's place (`Swap`). */
	change?: Change | null;
}

/** A face-down pile in someone's hand: drawn as a fan of backs. */
export interface MatPile {
	id: string;
	count: number;
	/** "cards", "development cards". */
	label: string;
	/** Painted icon URL matching the board/card artwork (takes precedence over default pile glyphs). */
	pic?: string;
	/** `back`: the game's card back; `alt`: a second kind (development, progress). */
	tone: 'back' | 'alt';
	/** Holding more than this costs you (a 7 halves a hand over the limit). */
	limit?: number;
	/** What going over `limit` costs, said when it is ("a 7 makes you discard half"). */
	overNote?: string;
}

/** One source of points ("Cities", 4), for the breakdown behind the score. */
export interface MatPoints {
	label: string;
	points: number;
}

export interface Mat {
	/** The score just changed (your money): for a moment the change takes its place. */
	change?: Change | null;
	seat: number;
	/** Points, or what stands for them where the score is secret ("+12k"). */
	score: number | string;
	/** Points to win, shown as "/10". */
	goal?: number;
	/** What `score` is when there is no goal ("a year"). */
	scoreLabel?: string;
	/** Points only this seat can see (yours: hidden relics). */
	hidden?: number;
	/** Where the points come from (its sum is `score`), shown when the score is asked about. */
	points?: MatPoints[];
	/** What the score is, in a sentence ("First to 13 points wins…"). */
	scoreNote?: string;
	piles: MatPile[];
	stats: MatStat[];
	/** Honours held ("Longest road +2"). */
	badges: string[];
	/** What a badge means, by its words. */
	badgeTips?: Record<string, string>;
}
