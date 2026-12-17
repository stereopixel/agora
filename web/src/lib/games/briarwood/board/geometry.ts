/**
 * Pure map geometry for Briarwood's terrain: curved footpaths, the river's chain and the lake's
 * outline, as point lists and ribbon polygons in board units. The painted woods
 * (`woods.ts`) draw from these.
 */
import { mulberry32, ptsStr, type Pt } from '#lib/games/svg.js';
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

function distPtSeg(px: number, py: number, a: Pt, b: Pt): number {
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

export function buildPathSpline(a: Pt, b: Pt, seed: number): Pt[] {
	const rnd = mulberry32(seed);
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const L = Math.hypot(dx, dy) || 1;
	const nx = -dy / L;
	const ny = dx / L;
	const bend = (rnd() * 0.14 - 0.07) * L;
	const sCurve = (rnd() * 0.08 - 0.04) * L;
	const ctrl: Pt[] = [
		a,
		{ x: a.x + dx * 0.3 + nx * (bend + sCurve), y: a.y + dy * 0.3 + ny * (bend + sCurve) },
		{ x: a.x + dx * 0.5 + nx * bend, y: a.y + dy * 0.5 + ny * bend },
		{ x: a.x + dx * 0.7 + nx * (bend - sCurve), y: a.y + dy * 0.7 + ny * (bend - sCurve) },
		b
	];
	return catmullRom(ctrl, 6);
}

export function extractRiverChain(board: Board): Pt[] {
	const adj = new Map<number, number[]>();
	for (const [a, b] of board.rivers) {
		if (!adj.has(a)) adj.set(a, []);
		if (!adj.has(b)) adj.set(b, []);
		adj.get(a)!.push(b);
		adj.get(b)!.push(a);
	}
	if (adj.size === 0) return [];
	const ends = [...adj.entries()].filter(([, v]) => v.length === 1).map(([k]) => k);
	let cur = ends[0] ?? [...adj.keys()][0];
	const visited = new Set<number>([cur]);
	const order = [cur];
	while (true) {
		const nxts = (adj.get(cur) ?? []).filter((n) => !visited.has(n));
		if (nxts.length === 0) break;
		cur = nxts[0];
		visited.add(cur);
		order.push(cur);
	}
	const raw = order.map((i) => ({ x: board.glades[i].x, y: board.glades[i].y }));
	if (raw.length < 2) return raw;
	const out: Pt[] = [];
	const d0x = raw[0].x - raw[1].x,
		d0y = raw[0].y - raw[1].y;
	const l0 = Math.hypot(d0x, d0y) || 1;
	out.push({ x: raw[0].x + (d0x / l0) * 320, y: raw[0].y + (d0y / l0) * 320 });
	for (let i = 0; i < raw.length; i++) {
		out.push(raw[i]);
		if (i < raw.length - 1) {
			const p = raw[i],
				q = raw[i + 1];
			const dx = q.x - p.x,
				dy = q.y - p.y;
			const len = Math.hypot(dx, dy) || 1;
			const bend = (i % 2 === 0 ? 1 : -1) * 36;
			out.push({ x: (p.x + q.x) / 2 - (dy / len) * bend, y: (p.y + q.y) / 2 + (dx / len) * bend });
		}
	}
	const last = raw[raw.length - 1],
		prev = raw[raw.length - 2];
	const d1x = last.x - prev.x,
		d1y = last.y - prev.y;
	const l1 = Math.hypot(d1x, d1y) || 1;
	out.push({ x: last.x + (d1x / l1) * 320, y: last.y + (d1y / l1) * 320 });
	return out;
}

export function buildLakePoly(board: Board): Pt[] {
	if (!board.lake?.length) return [];
	const raw = board.lake.map((i) => ({ x: board.glades[i].x, y: board.glades[i].y }));
	const cx = raw.reduce((s, p) => s + p.x, 0) / raw.length;
	const cy = raw.reduce((s, p) => s + p.y, 0) / raw.length;
	raw.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
	const ring: Pt[] = [];
	const n = raw.length;
	for (let i = 0; i < n; i++) {
		const a = raw[i],
			b = raw[(i + 1) % n];
		ring.push({ x: cx + (a.x - cx) * 0.74, y: cy + (a.y - cy) * 0.74 });
		const mx = (a.x + b.x) / 2,
			my = (a.y + b.y) / 2;
		const push = i % 2 === 0 ? 1.04 : 0.88;
		ring.push({ x: cx + (mx - cx) * push, y: cy + (my - cy) * push });
	}
	const closed = [...ring, ring[0]];
	return catmullRom(closed, 5).slice(0, -1);
}
