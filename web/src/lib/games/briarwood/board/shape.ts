/**
 * The engine's map as this table draws it: the glades spread apart so clearings are roomy and
 * routes long, then gently reshaped to the stage's aspect ratio (desktop landscape, tablet, or
 * phone portrait) so the woods fill the viewport cleanly without stretching clearings or pieces.
 * Pure.
 */
import { R } from '../board.logic.js';
import type { Board } from '../data.js';

/** How much further apart than on the printed map the glades stand. */
export const SPREAD = 1.48;
/** Maximum gentle aspect-ratio reshape factor along one axis. */
const STRETCH = 1.42;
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
 * `board` reshaped for a free stage of `area` pixels (any unit: only its aspect ratio counts).
 * Normalizes the glade bounding box around the center so maps with uneven raw margins (like Lake)
 * frame symmetrically with zero dead space.
 */
export function shapeBoard(board: Board, area?: { w: number; h: number } | null): Board {
	const e = extent(board);
	const inner = { w: Math.max(1, e.w - 2 * MARGIN), h: Math.max(1, e.h - 2 * MARGIN) };
	const cx = e.x + e.w / 2;
	const cy = e.y + e.h / 2;
	const plain = { w: inner.w * SPREAD + 2 * MARGIN, h: inner.h * SPREAD + 2 * MARGIN };
	const aspect = area && area.w > 0 && area.h > 0 ? area.w / area.h : plain.w / plain.h;
	const more = (target: number, side: number) =>
		Math.max(1, Math.min(STRETCH, (target - 2 * MARGIN) / (side * SPREAD)));
	const sx = SPREAD * more(aspect * plain.h, inner.w);
	const sy = SPREAD * more(plain.w / aspect, inner.h);
	const move = <T extends { x: number; y: number }>(p: T): T => ({
		...p,
		x: (p.x - cx) * sx + (inner.w * sx) / 2 + MARGIN,
		y: (p.y - cy) * sy + (inner.h * sy) / 2 + MARGIN
	});
	return {
		...board,
		glades: board.glades.map(move),
		forests: board.forests.map(move)
	};
}

/**
 * The Burrow (UW0.3) as one more glade beside the map: centred below it, at the index after the
 * map's. It has no paths: tunnels link it, and `PaintedWoods` draws those.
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
