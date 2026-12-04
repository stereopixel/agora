/**
 * Near misses on a board: a tap that lands just beside every target goes to the nearest one, as
 * long as it is within `reach` (board units; a fixed number of screen pixels on the caller's
 * side). Targets stay real buttons for keyboards and screen readers; this only helps fingers.
 */
export interface Point {
	x: number;
	y: number;
}

/** How far from a target (screen px) a tap still counts for it. */
export const SNAP_PX = 28;

/** A target: how far a board point is from it (0 inside), and what tapping it does. */
export interface Target {
	distance: (p: Point) => number;
	hit: () => void;
}

/** The nearest target within `reach` of `p`, or null. Ties go to the first listed. */
export function nearest(p: Point, reach: number, targets: Iterable<Target>): Target | null {
	let best: Target | null = null;
	let near = reach;
	for (const t of targets) {
		const d = t.distance(p);
		if (d < near || (best === null && d <= near)) {
			near = d;
			best = t;
		}
	}
	return best;
}

/** A point target (a corner). */
export const atPoint = (q: Point) => (p: Point) => Math.hypot(q.x - p.x, q.y - p.y);

/** A segment target (a side): distance to the closest point of the segment. */
export const alongSegment = (a: Point, b: Point) => (p: Point) => {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const len = dx * dx + dy * dy;
	const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
	return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};

/** A round area (a hex, roughly): 0 anywhere within `r` of its centre. */
export const inDisc = (c: Point, r: number) => (p: Point) =>
	Math.max(0, Math.hypot(c.x - p.x, c.y - p.y) - r);

/** Board units per screen pixel at an SVG's current size, from its screen matrix. */
export function unitsPerPixel(m: { a: number; b: number }): number {
	return 1 / Math.hypot(m.a, m.b);
}
