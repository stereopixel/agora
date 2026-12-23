/**
 * Where things are on a tile, from `shapes.json` (made by `art/marchwall/geometry.py`, the shapes the
 * pixel tiles are drawn from) and `stands.json` (where followers stand on each turn of a tile, picked
 * from the tile composer, `art/kit/compose_marchwall.py`). A tile is a 100 × 100 square, sides clockwise
 * from north, turned by `rot` quarter-turns clockwise about its centre; on the board a cell is 100.
 * Pure.
 */
import { LAYOUTS, type FeatureKind, type Piece, type Placed } from '#lib/engine/marchwall.js';
import shapes from './shapes.json';
import stands from './stands.json';

export const FRAME = 100;

export type Pt = [number, number];

export interface Shape {
	towns: number[][][];
	/** The walled parts of the towns' outlines. */
	walls: number[][][];
	roads: number[][][];
	/** Each field's outline rings (even-odd: a ring inside another is a hole). */
	fields: number[][][][];
	village: boolean;
	banner: number[] | null;
	priory: boolean;
}

/** Where a follower stands on each segment, on one turn of a tile, in the turned frame. */
export interface Stand {
	towns: Pt[];
	roads: Pt[];
	fields: Pt[];
	priory: Pt | null;
}

const SHAPES = shapes as unknown as Record<string, Shape>;
const STANDS = stands as unknown as Record<string, Stand[]>;

export const shapeOf = (layout: number): Shape => SHAPES[LAYOUTS[layout].id];

/** A point of the tile's frame after `rot` clockwise quarter-turns about the centre. */
export function turnPoint([x, y]: Pt, rot: number): Pt {
	switch (((rot % 4) + 4) % 4) {
		case 1:
			return [FRAME - y, x];
		case 2:
			return [FRAME - x, FRAME - y];
		case 3:
			return [y, FRAME - x];
		default:
			return [x, y];
	}
}

/** The SVG `transform` that turns a tile's frame. */
export const turnAttr = (rot: number) => `rotate(${(((rot % 4) + 4) % 4) * 90} 50 50)`;

/** Where a follower on `piece` stands on a tile turned `rot`, in the turned frame. In 3/4 view
 * what stands on a tile hides different ground at each turn, so each turn has its own spots. */
export function standOf(layout: number, rot: number, piece: Piece): Pt {
	const s = STANDS[LAYOUTS[layout].id][((rot % 4) + 4) % 4];
	if (piece === 'priory') return s.priory as Pt;
	if ('town' in piece) return s.towns[piece.town];
	if ('road' in piece) return s.roads[piece.road];
	return s.fields[piece.meadow];
}

/** What a follower on `piece` is there for: the kind of feature it stands on. */
export function jobOf(piece: Piece): FeatureKind {
	if (piece === 'priory') return 'priory';
	return 'town' in piece ? 'town' : 'road' in piece ? 'road' : 'field';
}

/** Where a follower on `piece` of a placed tile stands, in board units. */
export function boardSpot(p: Placed, piece: Piece): Pt {
	const [x, y] = standOf(p.tile, p.rot, piece);
	return [p.x * FRAME + x, p.y * FRAME + y];
}

/** Every piece a layout offers, in the engine's order: towns, roads, priory, fields. */
export function piecesOf(layout: number, farmers: boolean): Piece[] {
	const t = LAYOUTS[layout];
	return [
		...t.towns.map((_, town) => ({ town })),
		...t.roads.map((_, road) => ({ road })),
		...(t.priory ? ['priory' as const] : []),
		...(farmers ? t.fields.map((_, meadow) => ({ meadow })) : [])
	];
}

/** A follower's name by where it stands (R5.5, R13.1). */
export function pieceName(piece: Piece): string {
	if (piece === 'priory') return 'monk';
	if ('meadow' in piece) return 'herder';
	return 'town' in piece ? 'knight' : 'traveller';
}

export const points = (line: number[][]) => line.map((p) => p.join(',')).join(' ');

/** Rings as one SVG path. */
export const ringsPath = (rings: number[][][]) => rings.map((r) => `M${points(r)}Z`).join('');

/** The id of a layout's pixel art in one turn: its ground; `-up` adds what stands on it. */
export const tileRender = (layout: number, rot: number) =>
	`tile-${LAYOUTS[layout].id}-${((rot % 4) + 4) % 4}`;
