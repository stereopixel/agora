/**
 * Where things are on a tile, from `shapes.json` (made by `art/marchwall/geometry.py`, the same
 * shapes the Blender tiles are modelled from). A tile is a 100 × 100 square, sides clockwise from
 * north, turned by `rot` quarter-turns clockwise about its centre; on the board a cell is 100. Pure.
 */
import { LAYOUTS, type Piece, type Placed } from '#lib/engine/marchwall.js';
import shapes from './shapes.json';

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
	spots: { towns: number[][]; roads: number[][]; fields: number[][]; priory: number[] | null };
}

const SHAPES = shapes as unknown as Record<string, Shape>;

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

/** Where a follower on `piece` stands, in the layout's own frame (before turning). */
export function spotOf(layout: number, piece: Piece): Pt {
	const s = shapeOf(layout).spots;
	if (piece === 'priory') return s.priory as Pt;
	if ('town' in piece) return s.towns[piece.town] as Pt;
	if ('road' in piece) return s.roads[piece.road] as Pt;
	return s.fields[piece.meadow] as Pt;
}

/** Where a follower on `piece` of a placed tile stands, in board units. */
export function boardSpot(p: Placed, piece: Piece): Pt {
	const [x, y] = turnPoint(spotOf(p.tile, piece), p.rot);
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

/** The id of a layout's render in one turn (`renders.json`). */
export const tileRender = (layout: number, rot: number) =>
	`tile-${LAYOUTS[layout].id}-${((rot % 4) + 4) % 4}`;
