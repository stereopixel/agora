/**
 * The engine's map as this table draws it: the glades spread apart, so clearings are roomy and the
 * routes between them long, then stretched sideways or upwards to the shape of the stage, so the
 * woods are used instead of left empty at the sides. Only positions change. Pure.
 */
import { R } from '../board.logic.js';
import type { Board } from '../data.js';

/** How much further apart than on the printed map the glades stand. */
const SPREAD = 1.3;
/** The most a map is stretched one way to fill its stage. */
const STRETCH = 1.4;
/** From a glade's centre to the furthest thing drawn round it (its flag). */
export const MARGIN = R + 32;

/** The box the glades and what stands round them take. */
export function extent(board: Board) {
	const xs = board.glades.map((g) => g.x);
	const ys = board.glades.map((g) => g.y);
	const x = Math.min(...xs) - MARGIN;
	const y = Math.min(...ys) - MARGIN;
	return { x, y, w: Math.max(...xs) + MARGIN - x, h: Math.max(...ys) + MARGIN - y };
}

/**
 * The Burrow (UW0.3) as one more glade beside the map: centred below it, at the index after the
 * map's. It has no paths: tunnels link it, and `Terrain` draws those.
 */
export function withBurrow(board: Board): Board {
	const e = extent(board);
	const g = board.glades;
	const at = {
		index: g.length,
		x: e.x + e.w / 2,
		y: e.y + e.h + MARGIN - 40,
		suit: null,
		slots: 0,
		ruin: false,
		neighbours: [],
		forests: []
	};
	return { ...board, glades: [...g, at] };
}

/** `board` drawn for a free area of `area` pixels (any unit: only its shape counts). */
export function shapeBoard(board: Board, area: { w: number; h: number }): Board {
	const e = extent(board);
	const inner = { w: e.w - 2 * MARGIN, h: e.h - 2 * MARGIN };
	const cx = e.x + e.w / 2;
	const cy = e.y + e.h / 2;
	const plain = { w: inner.w * SPREAD + 2 * MARGIN, h: inner.h * SPREAD + 2 * MARGIN };
	const aspect = area.w > 0 && area.h > 0 ? area.w / area.h : plain.w / plain.h;
	const more = (target: number, side: number) =>
		Math.max(1, Math.min(STRETCH, (target - 2 * MARGIN) / (side * SPREAD)));
	const sx = SPREAD * more(aspect * plain.h, inner.w);
	const sy = SPREAD * more(plain.w / aspect, inner.h);
	const move = <T extends { x: number; y: number }>(p: T): T => ({
		...p,
		x: cx + (p.x - cx) * sx,
		y: cy + (p.y - cy) * sy
	});
	return { ...board, glades: board.glades.map(move), forests: board.forests.map(move) };
}
