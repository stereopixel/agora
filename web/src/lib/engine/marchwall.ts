/** Marchwall views and actions as the engine serializes them (crates/games/marchwall). */
import tiles from '#lib/games/marchwall/tiles.json';
import type { Place } from './index.js';

export type { Place };

/** What a side of a tile shows (R1.4). */
export type Kind = 'town' | 'road' | 'meadow';

/** One tile layout, from `tiles.json` (generated from `src/tiles.rs`). */
export interface TileDef {
	id: string;
	/** How many tiles in the box have this layout. */
	copies: number;
	/** N, E, S, W on the tile as drawn. */
	sides: Kind[];
	/** Each town segment as a side mask (bit d = side d). */
	towns: number[];
	/** Each road segment as a side mask; a one-side road ends on the tile. */
	roads: number[];
	/**
	 * Each field: `slots` over the 12 perimeter thirds (bit `side * 3 + third`, clockwise from the
	 * north-west corner) and `towns` with bit i for each town segment it touches (R13.3, R13.4).
	 */
	fields: { slots: number; towns: number }[];
	priory: boolean;
	banner: boolean;
}

/** Every layout, by its index in the engine (`tile` on the board). */
export const LAYOUTS = tiles as TileDef[];

/** Where a follower stands on a tile (R5.5): a knight, a traveller, a monk or a herder (R13.1). */
export type Piece = { town: number } | { road: number } | 'priory' | { meadow: number };

export interface Placed {
	x: number;
	y: number;
	/** Index into {@link LAYOUTS}. */
	tile: number;
	/** Clockwise quarter-turns. */
	rot: number;
}

export interface Follower {
	seat: number;
	/** Index into the board's tiles. */
	tile: number;
	piece: Piece;
}

export type FeatureKind = 'town' | 'road' | 'priory' | 'field';

export interface Member {
	/** Index into the board's tiles. */
	tile: number;
	piece: Piece;
}

export interface Feature {
	kind: FeatureKind;
	members: Member[];
	/** How many tiles it lies on. */
	tiles: number;
	/** Open edges (or empty cells round a priory) before it closes; 0 for a field. */
	gaps: number;
	/** What it is worth now: complete, unfinished, or (a field) for its completed towns. */
	points: number;
	/** One entry per follower standing on it. */
	holders: number[];
}

/** A feature a placement would complete (R6). */
export interface Closing {
	kind: FeatureKind;
	tiles: number;
	points: number;
	/** Who would score it with the followers now on it; empty if it is free. */
	seats: number[];
}

/** A spot on the tile as it would lie, and the feature it joins on the board as it would then stand. */
export interface Spot {
	piece: Piece;
	/** You may send a follower there: the feature is free and your supply is not empty. */
	open: boolean;
	/** Member `tile` indexes count the new tile last (`board.length`). */
	feature: Feature;
}

/** One legal placement of the drawn tile: what it closes and where a follower could stand. */
export interface Preview {
	x: number;
	y: number;
	rot: number;
	closes: Closing[];
	spots: Spot[];
}

export type Event =
	| { kind: 'placed'; seat: number; x: number; y: number; tile: number; rot: number }
	| { kind: 'discarded'; seat: number; tile: number }
	| { kind: 'deployed'; seat: number; tile: number; piece: Piece }
	| {
			kind: 'scored';
			feature: FeatureKind;
			members: Member[];
			points: number;
			seats: number[];
			returned: Follower[];
			/** Scored at the end of the game (R10). */
			last: boolean;
	  }
	| { kind: 'finished' };

export type Phase = 'setup' | 'drawing' | 'placing' | 'finished';

export interface PublicView {
	phase: Phase;
	seats: number;
	turn: number;
	farmers: boolean;
	/** Tiles left in the draw pile. */
	pile: number;
	/** Layout of the tile to place, once shown. */
	drawn: number | null;
	board: Placed[];
	/** Index into `board` of the tile placed last. */
	placed: number | null;
	followers: Follower[];
	supply: number[];
	scores: number[];
	features: Feature[];
	events: Event[];
	/** Events ever logged: `events` keeps the latest. */
	seq: number;
	outcome: Place[] | null;
	/** How the game went, once it is over (R10.4). */
	tally: Tally | null;
}

export interface Tally {
	/** Everyone's points after each tile placed, then after the final count. */
	turns: number[][];
	/** What each kind of feature paid each seat. */
	from: Record<FeatureKind, number>[];
}

export interface PrivateView {
	seat: number;
	/** Every legal placement of the drawn tile, with what it closes and its follower spots:
	 * only while this seat is to place it (only the mover's replica works them out). */
	previews: Preview[];
}

/** The whole turn, sent once: the tile and the follower on it, or none. */
export type Action = { kind: 'play'; x: number; y: number; rot: number; deploy: Piece | null };

/** Piece key for comparisons and Svelte keys. */
export function pieceKey(p: Piece): string {
	if (p === 'priory') return 'priory';
	if ('town' in p) return `town${p.town}`;
	if ('road' in p) return `road${p.road}`;
	return `meadow${p.meadow}`;
}

/** Same piece? */
export function samePiece(a: Piece, b: Piece): boolean {
	return pieceKey(a) === pieceKey(b);
}
