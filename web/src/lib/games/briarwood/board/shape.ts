/** The board's extent, and the Burrow added under the map (Underworld). Pure. */
import { R } from '../board.logic.js';
import type { Board } from '../data.js';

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
