/**
 * Where the tutorial's card goes (docs/tutorials.md, "Beside the action"): next to what the step
 * is about, on whichever side covers the least of what is in play.
 *
 * Pure: the overlay measures the target, the card and the things to keep clear each frame and
 * asks this where the card sits. `keep` rects weigh by how much they matter: the target and the
 * places you can act or that are lit (`hard`) cost far more to cover than a region such as your
 * side of the table (`soft`), which the card may overlap when nothing better fits. The target itself
 * costs most of all.
 */

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Keep extends Rect {
	/** How much covering it costs, per pixel covered: hard things (1) weigh far more than soft ones. */
	weight: number;
}

export type Side = 'right' | 'left' | 'below' | 'above' | 'edge';

export interface Placement {
	x: number;
	y: number;
	side: Side;
	/** Where the pointer meets the card's edge, in px from the card's top (left/right) or left (above/below). */
	pointer: number | null;
	/** What the place covers, weighted (0: nothing in play). */
	cost: number;
}

/** The gap between target and card, where the pointer sits. */
export const GAP = 14;
/** The card keeps this far from the viewport's edges. */
export const MARGIN = 8;

export const HARD = 3;
export const SOFT = 0.04;
/** What the step points at: covered only when every other place covers it too. */
const TARGET = 1000;

function overlap(a: Rect, b: Rect): number {
	const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
	const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
	return w > 0 && h > 0 ? w * h : 0;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** What covering `at` costs: every keep rect it overlaps, by weight. */
function coverCost(at: Rect, keep: readonly Keep[]): number {
	let c = 0;
	for (const k of keep) c += overlap(at, k) * k.weight;
	return c;
}

/**
 * Places a card of `card` size beside `target` inside `view` (minus `bottom`, the bar's height),
 * keeping clear of `keep`. Order of preference on a tie: right, left, below, above. With no
 * target, or when every side costs more than the fallback, the card goes to the edge of the view
 * farthest from the target, above the bar.
 */
export function placeCoach(
	target: Rect | null,
	card: { w: number; h: number },
	keep: readonly Keep[],
	view: { w: number; h: number },
	bottom = 0
): Placement {
	const maxX = view.w - card.w - MARGIN;
	const maxY = view.h - bottom - card.h - MARGIN;
	const candidates: Placement[] = [];
	const clear: readonly Keep[] = target ? [...keep, { ...target, weight: TARGET }] : keep;
	if (target) {
		const cy = target.y + target.h / 2;
		const cx = target.x + target.w / 2;
		const sides: Array<[Side, number, number]> = [
			['right', target.x + target.w + GAP, cy - card.h / 2],
			['left', target.x - GAP - card.w, cy - card.h / 2],
			['below', cx - card.w / 2, target.y + target.h + GAP],
			['above', cx - card.w / 2, target.y - GAP - card.h]
		];
		for (const [side, rx, ry] of sides) {
			// the side itself must fit: a card pushed back over its target is no placement
			if (side === 'right' && rx > maxX) continue;
			if (side === 'left' && rx < MARGIN) continue;
			if (side === 'below' && ry > maxY) continue;
			if (side === 'above' && ry < MARGIN) continue;
			const x = clamp(rx, MARGIN, maxX);
			const y = clamp(ry, MARGIN, maxY);
			const horizontal = side === 'right' || side === 'left';
			const along = horizontal ? cy - y : cx - x;
			const len = horizontal ? card.h : card.w;
			const pointer = along >= 12 && along <= len - 12 ? along : null;
			candidates.push({ x, y, side, pointer, cost: coverCost({ x, y, ...card }, clear) });
		}
	}
	// the fallback: the bottom (or top) corner of the view away from the target
	const right = !target || target.x + target.w / 2 < view.w / 2;
	const low = !target || target.y + target.h / 2 < (view.h - bottom) / 2;
	for (const [ex, ey] of [
		[right ? maxX : MARGIN, low ? maxY : MARGIN],
		[right ? MARGIN : maxX, low ? maxY : MARGIN],
		[right ? maxX : MARGIN, low ? MARGIN : maxY],
		// halfway down, over the middle of the table (a phone's board, between its cards and sheet)
		[right ? maxX : MARGIN, (maxY + MARGIN) / 2]
	]) {
		const x = clamp(ex, MARGIN, maxX);
		const y = clamp(ey, MARGIN, maxY);
		// far from what it's about: dearer than a side that only overlaps soft regions (a card's
		// worth of them, and then some), so the card stays near its target when it can
		candidates.push({
			x,
			y,
			side: 'edge',
			pointer: null,
			cost: coverCost({ x, y, ...card }, clear) + card.w * card.h * SOFT * 1.5
		});
	}
	let best = candidates[0];
	for (const c of candidates) if (c.cost < best.cost - 0.5) best = c;
	return best;
}
