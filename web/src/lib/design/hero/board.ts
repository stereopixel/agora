/**
 * The home page's board: no game in particular. A square board seen from a corner, a track of
 * tiles round its edge and a plaza in the middle. Pure geometry; `HeroBoard.svelte` draws it.
 */
export type Cell = readonly [u: number, v: number];
export type Point = readonly [x: number, y: number];

/** Tiles along each side. */
export const SIZE = 7;
/** Half the width and half the height of one tile on screen (2:1 isometric). */
export const HW = 50;
export const HH = 25;
/** How thick the board is. */
export const DEPTH = 28;

export const VIEW = { x: -380, y: -64, width: 760, height: 468 };

/** Board coordinates (in tiles, from the far corner) to the screen. */
export const iso = (u: number, v: number): Point => [(u - v) * HW, (u + v) * HH];

export const cellCentre = ([u, v]: Cell): Point => iso(u + 0.5, v + 0.5);

export const points = (list: readonly Point[]) => list.map((p) => p.join(',')).join(' ');

/** The outline of a `w`×`h` patch of tiles, shrunk by `inset` tiles on every side. */
export const patch = (u: number, v: number, w = 1, h = 1, inset = 0) =>
	points([
		iso(u + inset, v + inset),
		iso(u + w - inset, v + inset),
		iso(u + w - inset, v + h - inset),
		iso(u + inset, v + h - inset)
	]);

const last = SIZE - 1;
const run = Array.from({ length: last }, (_, i) => i);

/** Clockwise round the edge, from the far corner. */
export const TRACK: readonly Cell[] = [
	...run.map((i): Cell => [i, 0]),
	...run.map((i): Cell => [last, i]),
	...run.map((i): Cell => [last - i, last]),
	...run.map((i): Cell => [0, last - i])
];

export type TileKind = 'start' | 'corner' | 'seat' | 'star' | 'plain' | 'alt';

export function tileKind(i: number): TileKind {
	if (i % last === 0) return i === 2 * last ? 'start' : 'corner';
	if (i % last === 3) return i % (2 * last) === 3 ? 'star' : 'seat';
	return i % 2 ? 'alt' : 'plain';
}

/** The seat colour a `seat` tile is painted in: one per side. */
export const tileSeat = (i: number) => Math.floor(i / last) % 4;

export interface Piece {
	seat: number;
	/** Index into `TRACK`. */
	cell: number;
	/** This one takes a hop now and then. */
	hops?: boolean;
}

/** Back to front, so nearer pawns paint over farther ones. */
export const PAWNS: readonly Piece[] = (
	[
		{ seat: 0, cell: 2 },
		{ seat: 1, cell: 20 },
		{ seat: 2, cell: 8 },
		{ seat: 3, cell: 14, hops: true }
	] satisfies Piece[]
).sort((a, b) => cellCentre(TRACK[a.cell])[1] - cellCentre(TRACK[b.cell])[1]);
