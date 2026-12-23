/**
 * Pure map geometry for Briarwood's terrain: curved footpaths, the river's chain and the lake's
 * outline, as point lists and ribbon polygons in board units. The painted woods
 * (`woods.ts`) draw from these.
 */
import { ptsStr, type Pt } from '#lib/games/svg.js';
import type { Board } from '../data.js';

export function catmullRom(pts: Pt[], samplesPerSeg = 8): Pt[] {
	if (pts.length < 2) return pts;
	const ext = [pts[0], ...pts, pts[pts.length - 1]];
	const out: Pt[] = [];
	for (let i = 1; i < ext.length - 2; i++) {
		const [p0, p1, p2, p3] = [ext[i - 1], ext[i], ext[i + 1], ext[i + 2]];
		for (let s = 0; s < samplesPerSeg; s++) {
			const t = s / samplesPerSeg;
			const t2 = t * t;
			const t3 = t2 * t;
			out.push({
				x:
					0.5 *
					(2 * p1.x +
						(-p0.x + p2.x) * t +
						(2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
						(-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
				y:
					0.5 *
					(2 * p1.y +
						(-p0.y + p2.y) * t +
						(2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
						(-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
			});
		}
	}
	out.push(pts[pts.length - 1]);
	return out;
}

export function normalsOf(pts: Pt[]): Pt[] {
	const n = pts.length;
	return pts.map((_, i) => {
		const p0 = pts[Math.max(0, i - 1)];
		const p1 = pts[Math.min(n - 1, i + 1)];
		const dx = p1.x - p0.x;
		const dy = p1.y - p0.y;
		const len = Math.hypot(dx, dy) || 1;
		return { x: -dy / len, y: dx / len };
	});
}

export function ribbonPoly(pts: Pt[], norms: Pt[], offL: number[], offR: number[]): string {
	const left: Pt[] = [];
	const right: Pt[] = [];
	for (let i = 0; i < pts.length; i++) {
		left.push({ x: pts[i].x + norms[i].x * offL[i], y: pts[i].y + norms[i].y * offL[i] });
		right.push({ x: pts[i].x + norms[i].x * offR[i], y: pts[i].y + norms[i].y * offR[i] });
	}
	return ptsStr([...left, ...right.reverse()]);
}

export function distPtSeg(px: number, py: number, a: Pt, b: Pt): number {
	const vx = b.x - a.x;
	const vy = b.y - a.y;
	const l2 = vx * vx + vy * vy;
	if (l2 < 1e-6) return Math.hypot(px - a.x, py - a.y);
	const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / l2));
	return Math.hypot(px - (a.x + t * vx), py - (a.y + t * vy));
}

export function distPtPolyline(px: number, py: number, pts: Pt[]): number {
	let best = 1e9;
	for (let i = 0; i < pts.length - 1; i++) {
		const d = distPtSeg(px, py, pts[i], pts[i + 1]);
		if (d < best) best = d;
	}
	return best;
}

export function pointInPoly(px: number, py: number, poly: Pt[]): boolean {
	let inside = false;
	for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
		const xi = poly[i].x,
			yi = poly[i].y;
		const xj = poly[j].x,
			yj = poly[j].y;
		if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi) {
			inside = !inside;
		}
	}
	return inside;
}

/** Whether segments `a`–`b` and `c`–`d` cross. */
export function crosses(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
	const side = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
	return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/** Where two lines cross, with the first one's direction there (radians). */
export function meetings(one: Pt[], two: Pt[]): { x: number; y: number; angle: number }[] {
	const out: { x: number; y: number; angle: number }[] = [];
	for (let i = 0; i < one.length - 1; i++)
		for (let j = 0; j < two.length - 1; j++) {
			const [a, b, c, d] = [one[i], one[i + 1], two[j], two[j + 1]];
			if (!crosses(a, b, c, d)) continue;
			const [rx, ry, sx, sy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
			const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / (rx * sy - ry * sx || 1);
			out.push({ x: a.x + t * rx, y: a.y + t * ry, angle: Math.atan2(ry, rx) });
		}
	return out;
}

/**
 * A line from `a` to `b` bowed sideways by `bend` of its length, with a slight sway. `most`: the
 * length counted at most, so a long line across a wide screen doesn't bow off it.
 */
export function bowed(a: Pt, b: Pt, bend: number, sway = 0, most = Infinity): Pt[] {
	const [dx, dy] = [b.x - a.x, b.y - a.y];
	const k = Math.min(1, most / (Math.hypot(dx, dy) || 1));
	const at = (t: number, off: number) => ({
		x: a.x + dx * t - dy * off * k,
		y: a.y + dy * t + dx * off * k
	});
	return catmullRom(
		[a, at(0.27, bend * 0.75 + sway), at(0.5, bend), at(0.73, bend * 0.75 - sway), b],
		7
	);
}

/** The river's glades in order, from one end to the other. */
export function riverChain(board: Board): number[] {
	const adj = new Map<number, number[]>();
	for (const [a, b] of board.rivers) {
		adj.set(a, [...(adj.get(a) ?? []), b]);
		adj.set(b, [...(adj.get(b) ?? []), a]);
	}
	let cur: number | undefined = [...adj].find(([, v]) => v.length === 1)?.[0];
	const order: number[] = [];
	while (cur !== undefined) {
		order.push(cur);
		cur = adj.get(cur)?.find((n) => !order.includes(n));
	}
	return order;
}

/** The lake's shore: a smooth ring reaching in under each lakeside glade. */
export function buildLakePoly(board: Board): Pt[] {
	if (!board.lake?.length) return [];
	const raw = board.lake.map((i) => ({ x: board.glades[i].x, y: board.glades[i].y }));
	const cx = raw.reduce((s, p) => s + p.x, 0) / raw.length;
	const cy = raw.reduce((s, p) => s + p.y, 0) / raw.length;
	raw.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
	const ring = raw.flatMap((a, i) => {
		const b = raw[(i + 1) % raw.length];
		const mid = (t: number, k: number) => ({
			x: cx + (a.x + (b.x - a.x) * t - cx) * k,
			y: cy + (a.y + (b.y - a.y) * t - cy) * k
		});
		return [mid(0, 0.8), mid(0.33, i % 2 ? 0.98 : 0.9), mid(0.67, i % 2 ? 0.9 : 1)];
	});
	const n = ring.length;
	// round again at both ends so the shore has no corner where it closes
	const smooth = catmullRom([ring[n - 2], ring[n - 1], ...ring, ring[0], ring[1]], 6);
	return smooth.slice(12, 12 + n * 6);
}
