/**
 * Pure, deterministic, high-performance terrain geometry builder for Briarwood's reshapeable
 * SVG + baked-WebP woodland board. Runs in <1ms on resize and is memoized across moves/pan/zoom:
 *   - Trackless curved dirt/gravel footpaths + exact midpoints for Mountain rubble
 *   - Parametric 926-style river ribbons (standard & frost) or multi-cove 926-style lake
 *   - Smooth sunlit glade clearings & cobblestone slot pads aligned with `px-layout.json`
 *   - Full-canopy-aware, Vagabond-pocket-aware Y-sorted WebP tree/bush/rock scatter
 */
import type { BoardId } from '#lib/engine/briarwood.js';
import { hashStr, mulberry32, ptsStr, type Pt } from '#lib/games/svg.js';
import { R } from '../board.logic.js';
import type { Board } from '../data.js';
import { PX } from '../px.js';
import LAYOUT from './px-layout.json';
import { PX_UNIT } from './px.js';
import { extent } from './shape.js';

export interface PolyShape {
	points: string;
	fill: string;
	opacity?: number;
}

export interface TreeStamp {
	href: string;
	x: number;
	y: number;
	w: number;
	h: number;
	flip: boolean;
	cx: number;
}

export interface GladeClearing {
	index: number;
	outer: string;
	mid: string;
	sun: string;
	slots: { cx: number; cy: number; rx: number; ry: number }[];
	flowers: { x: number; y: number; r: number; fill: string }[];
}

export interface TerrainScene {
	groundBase: string;
	box: { x: number; y: number; w: number; h: number };
	patches: PolyShape[];
	paths: PolyShape[];
	clearings: GladeClearing[];
	water: PolyShape[];
	lilies: { x: number; y: number; r: number; bloom: boolean }[];
	stamps: TreeStamp[];
	pathMids: Map<string, { x: number; y: number }>;
	clearingOuterFill: string;
	clearingMidFill: string;
	clearingSunFill: string;
}

interface ElemMeta {
	w: number;
	h: number;
	fy: number;
	prop: boolean;
}

const ELEM_META: Record<string, ElemMeta> = {
	tree_oak_green: { w: 280, h: 310, fy: 0.89, prop: false },
	tree_autumn_maple: { w: 270, h: 315, fy: 0.9, prop: false },
	tree_willow: { w: 290, h: 320, fy: 0.9, prop: false },
	tree_blossom: { w: 280, h: 305, fy: 0.89, prop: false },
	tree_alpine_pine: { w: 260, h: 325, fy: 0.91, prop: false },
	tree_frost_spruce: { w: 240, h: 325, fy: 0.91, prop: false },
	tree_frost_oak: { w: 280, h: 310, fy: 0.89, prop: false },
	tree_spruce: { w: 210, h: 300, fy: 0.92, prop: false },
	tree_poplar_926: { w: 190, h: 300, fy: 0.92, prop: false },
	tree_cliff_pine: { w: 250, h: 300, fy: 0.9, prop: false },
	mountain_crag: { w: 220, h: 250, fy: 0.88, prop: true },
	mountain_boulder: { w: 165, h: 120, fy: 0.82, prop: true },
	boulder_926: { w: 165, h: 125, fy: 0.82, prop: true },
	bush_sunlit: { w: 115, h: 80, fy: 0.82, prop: true },
	bush_meadow: { w: 115, h: 80, fy: 0.82, prop: true },
	bush_clump: { w: 110, h: 78, fy: 0.82, prop: true }
};

interface BiomeCfg {
	groundBase: string;
	groundPatches: string[];
	pathEdge: string;
	pathBase: string;
	pathMid: string;
	pathSun: string;
	pathPebble: string;
	clearingOuter: string;
	clearingMid: string;
	clearingSun: string;
	flowerCols: string[];
	trees: [string, number][];
	riverTrees: [string, number][];
	props: [string, number][];
}

const BIOME: Record<BoardId, BiomeCfg> = {
	standard: {
		groundBase: '#3c6131',
		groundPatches: ['#466f37', '#35582b', '#4d773b', '#395d2e'],
		pathEdge: '#5e432d',
		pathBase: '#876546',
		pathMid: '#a17c57',
		pathSun: '#b8946e',
		pathPebble: '#6e5038',
		clearingOuter: '#669444',
		clearingMid: '#7fae4e',
		clearingSun: '#96c45c',
		flowerCols: ['#f7e68b', '#fcfaf0', '#f0a684'],
		trees: [
			['tree_oak_green', 34],
			['tree_autumn_maple', 26],
			['tree_spruce', 16],
			['tree_poplar_926', 12],
			['tree_blossom', 7],
			['tree_willow', 5]
		],
		riverTrees: [
			['tree_willow', 52],
			['tree_oak_green', 26],
			['tree_autumn_maple', 12],
			['tree_blossom', 10]
		],
		props: [
			['bush_sunlit', 46],
			['bush_meadow', 36],
			['boulder_926', 18]
		]
	},
	lake: {
		groundBase: '#365e34',
		groundPatches: ['#3f6c3b', '#2e542e', '#467440', '#335a32'],
		pathEdge: '#5c4430',
		pathBase: '#866649',
		pathMid: '#9f7d5a',
		pathSun: '#b69470',
		pathPebble: '#6b513a',
		clearingOuter: '#649345',
		clearingMid: '#7cae50',
		clearingSun: '#94c45e',
		flowerCols: ['#fcfaf2', '#f7e68b', '#c6e2f5'],
		trees: [
			['tree_oak_green', 38],
			['tree_willow', 24],
			['tree_blossom', 20],
			['tree_spruce', 18]
		],
		riverTrees: [
			['tree_willow', 58],
			['tree_oak_green', 24],
			['tree_blossom', 18]
		],
		props: [
			['bush_meadow', 48],
			['bush_sunlit', 32],
			['boulder_926', 20]
		]
	},
	mountain: {
		groundBase: '#425243',
		groundPatches: ['#4d5e4d', '#3a493b', '#576654', '#465448'],
		pathEdge: '#4a4a4e',
		pathBase: '#727278',
		pathMid: '#8a8a90',
		pathSun: '#a3a2a6',
		pathPebble: '#57585e',
		clearingOuter: '#6b7e55',
		clearingMid: '#829564',
		clearingSun: '#99ab76',
		flowerCols: ['#f0e8c8', '#d6d4d8', '#e6c88a'],
		trees: [
			['tree_alpine_pine', 38],
			['tree_spruce', 24],
			['tree_cliff_pine', 20],
			['tree_oak_green', 18]
		],
		riverTrees: [
			['tree_alpine_pine', 50],
			['tree_spruce', 32],
			['tree_cliff_pine', 18]
		],
		props: [
			['mountain_crag', 38],
			['mountain_boulder', 34],
			['boulder_926', 14],
			['bush_clump', 14]
		]
	},
	frost: {
		groundBase: '#bccad8',
		groundPatches: ['#cddae6', '#aebfd0', '#dce6f0', '#b5c5d4'],
		pathEdge: '#6b737e',
		pathBase: '#8c949e',
		pathMid: '#a3aab3',
		pathSun: '#bcc3cc',
		pathPebble: '#636c78',
		clearingOuter: '#b4c8d8',
		clearingMid: '#d3e1ec',
		clearingSun: '#edf4f9',
		flowerCols: ['#ffffff', '#c5dfee', '#e3edf5'],
		trees: [
			['tree_frost_spruce', 46],
			['tree_frost_oak', 30],
			['tree_alpine_pine', 14],
			['tree_spruce', 10]
		],
		riverTrees: [
			['tree_frost_oak', 54],
			['tree_frost_spruce', 46]
		],
		props: [
			['mountain_boulder', 46],
			['boulder_926', 32],
			['mountain_crag', 22]
		]
	}
};

function weightedChoice(items: [string, number][], rnd: () => number): string {
	let total = 0;
	for (const [, w] of items) total += w;
	let r = rnd() * total;
	for (const [k, w] of items) {
		r -= w;
		if (r <= 0) return k;
	}
	return items[items.length - 1][0];
}

function organicCircle(cx: number, cy: number, r: number, seed: number, n = 28, amp = 0.028): string {
	const rnd = mulberry32(seed);
	const p1 = rnd() * Math.PI * 2;
	const p2 = rnd() * Math.PI * 2;
	const pts: Pt[] = [];
	for (let i = 0; i < n; i++) {
		const a = (i / n) * Math.PI * 2;
		const w = 1 + amp * Math.sin(3 * a + p1) + amp * 0.55 * Math.cos(5 * a + p2);
		pts.push({ x: cx + Math.cos(a) * r * w, y: cy + Math.sin(a) * r * w });
	}
	return ptsStr(pts);
}

function catmullRom(pts: Pt[], samplesPerSeg = 8): Pt[] {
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

function normalsOf(pts: Pt[]): Pt[] {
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

function ribbonPoly(pts: Pt[], norms: Pt[], offL: number[], offR: number[]): string {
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

function distPtPolyline(px: number, py: number, pts: Pt[]): number {
	let best = 1e9;
	for (let i = 0; i < pts.length - 1; i++) {
		const d = distPtSeg(px, py, pts[i], pts[i + 1]);
		if (d < best) best = d;
	}
	return best;
}

function pointInPoly(px: number, py: number, poly: Pt[]): boolean {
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

function buildPathSpline(a: Pt, b: Pt, seed: number): Pt[] {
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

function extractRiverChain(board: Board): Pt[] {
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

function buildLakePoly(board: Board): Pt[] {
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

/** Build the complete reshapeable terrain scene for `board` (excluding the Burrow glade). */
export function buildTerrainScene(board: Board, hasBurrow: boolean): TerrainScene {
	const mapGlades = hasBurrow ? board.glades.slice(0, -1) : board.glades;
	const cfg = BIOME[board.id];
	const e = extent({ ...board, glades: mapGlades });
	const pad = R * 2.2;
	const box = { x: e.x - pad, y: e.y - pad, w: e.w + pad * 2, h: e.h + pad * 2 };
	const rnd = mulberry32(hashStr(`${board.id}:${Math.round(e.w)}x${Math.round(e.h)}`));

	// 1. Dappled woodland ground patches
	const patches: PolyShape[] = [];
	for (let i = 0; i < 34; i++) {
		const px = box.x + rnd() * box.w;
		const py = box.y + rnd() * box.h;
		const rad = R * (0.7 + rnd() * 1.0);
		patches.push({
			points: organicCircle(px, py, rad, i * 31 + 7, 16, 0.14),
			fill: cfg.groundPatches[Math.floor(rnd() * cfg.groundPatches.length)],
			opacity: 0.48
		});
	}

	// 2. Trackless dirt/gravel footpaths + exact midpoints for closed Mountain rubble
	const pathSplines: Pt[][] = [];
	const pathMids = new Map<string, { x: number; y: number }>();
	const paths: PolyShape[] = [];
	const pathHw = R * 0.175;
	board.paths.forEach(([a, b], idx) => {
		const sp = buildPathSpline(mapGlades[a], mapGlades[b], idx * 73 + 11);
		pathSplines.push(sp);
		const mid = sp[Math.floor(sp.length / 2)];
		pathMids.set(`${Math.min(a, b)}-${Math.max(a, b)}`, mid);

		const norms = normalsOf(sp);
		const n = sp.length;
		const wEdge = Array.from({ length: n }, (_, i) => pathHw * (1.28 + 0.1 * Math.sin(i * 0.9)));
		const wBase = Array.from({ length: n }, (_, i) => pathHw * (1.02 + 0.08 * Math.sin(i * 0.9 + 1)));
		const wMid = Array.from({ length: n }, () => pathHw * 0.72);
		const wSun = Array.from({ length: n }, () => pathHw * 0.36);

		paths.push({
			points: ribbonPoly(sp, norms, wEdge.map((v) => -v), wEdge),
			fill: cfg.pathEdge,
			opacity: 0.85
		});
		paths.push({
			points: ribbonPoly(sp, norms, wBase.map((v) => -v), wBase),
			fill: cfg.pathBase
		});
		paths.push({
			points: ribbonPoly(sp, norms, wMid.map((v) => -v * 0.9), wMid.map((v) => v * 0.85)),
			fill: cfg.pathMid,
			opacity: 0.92
		});
		paths.push({
			points: ribbonPoly(sp, norms, wSun.map((v) => -v - 1.2), wSun.map((v) => v - 1.2)),
			fill: cfg.pathSun,
			opacity: 0.72
		});
	});

	// 3. Smooth sunlit clearings + cobblestone slot pads aligned with `px-layout.json`
	const slotsMap = LAYOUT.slots as Record<string, number[][]>;
	const clearings: GladeClearing[] = mapGlades.map((g) => {
		const rawSlots = slotsMap[String(g.slots)] ?? [];
		const flowers = Array.from({ length: 6 }, () => {
			const ang = rnd() * Math.PI * 2;
			const rad = R * (0.32 + rnd() * 0.5);
			return {
				x: g.x + Math.cos(ang) * rad,
				y: g.y + Math.sin(ang) * rad,
				r: 1.8 + rnd() * 1.4,
				fill: cfg.flowerCols[Math.floor(rnd() * cfg.flowerCols.length)]
			};
		});
		return {
			index: g.index,
			outer: organicCircle(g.x, g.y, R * 1.07, g.index * 53 + 19, 32, 0.028),
			mid: organicCircle(g.x, g.y, R * 0.99, g.index * 53 + 27, 32, 0.022),
			sun: organicCircle(g.x - R * 0.09, g.y - R * 0.09, R * 0.74, g.index * 53 + 35, 24, 0.03),
			slots: rawSlots.map(([sx, sy]) => ({
				cx: g.x + sx * PX_UNIT,
				cy: g.y + sy * PX_UNIT,
				rx: 18 * PX_UNIT,
				ry: 10.5 * PX_UNIT
			})),
			flowers
		};
	});

	// 4. Parametric 926-style Lake OR River
	const water: PolyShape[] = [];
	const lilies: { x: number; y: number; r: number; bloom: boolean }[] = [];
	const lakePoly = buildLakePoly(board);
	let riverSmooth: Pt[] = [];

	if (lakePoly.length > 0) {
		const cx = lakePoly.reduce((s, p) => s + p.x, 0) / lakePoly.length;
		const cy = lakePoly.reduce((s, p) => s + p.y, 0) / lakePoly.length;
		const scalePoly = (s: number, ox = 0, oy = 0) =>
			ptsStr(lakePoly.map((p) => ({ x: cx + (p.x - cx) * s + ox, y: cy + (p.y - cy) * s + oy })));
		water.push({ points: scalePoly(1.06), fill: '#1a382b', opacity: 0.72 });
		water.push({ points: scalePoly(1.02), fill: '#3f5a4a' });
		water.push({ points: scalePoly(1.0), fill: '#1c5360' });
		water.push({ points: scalePoly(0.955), fill: '#287683' });
		water.push({ points: scalePoly(0.87, -2, -2), fill: '#3598a2' });
		water.push({ points: scalePoly(0.72, -5, -4), fill: '#40b2b7' });
		water.push({ points: scalePoly(0.5, -8, -6), fill: '#57c4c4', opacity: 0.72 });
		// Contour ripple highlights
		water.push({ points: scalePoly(0.8, -4, -3), fill: '#3ed2d6', opacity: 0.25 });
		water.push({ points: scalePoly(0.56, -7, -6), fill: '#96dcdd', opacity: 0.28 });
		// Lily pads near quiet coves
		for (let i = 2; i < lakePoly.length; i += Math.max(4, Math.floor(lakePoly.length / 8))) {
			const p = lakePoly[i];
			lilies.push({
				x: p.x * 0.87 + cx * 0.13,
				y: p.y * 0.87 + cy * 0.13,
				r: 6 + rnd() * 3.5,
				bloom: rnd() < 0.55
			});
		}
	} else if (board.rivers.length > 0) {
		const chain = extractRiverChain(board);
		riverSmooth = catmullRom(chain, 8);
		const norms = normalsOf(riverSmooth);
		const n = riverSmooth.length;
		const hw = R * 0.22;
		const isFrost = board.id === 'frost';
		const bankCol = isFrost ? '#dce6ef' : '#244028';
		const deepCol = isFrost ? '#3f6e86' : '#246672';
		const midCol = isFrost ? '#5c94b0' : '#3598a2';
		const litCol = isFrost ? '#8ec0d8' : '#40b2b7';
		const hiCol = isFrost ? '#dceef7' : '#96dcdd';

		const w0 = Array.from({ length: n }, (_, i) => hw * (1.3 + 0.08 * Math.sin(i * 0.7)));
		const w1 = Array.from({ length: n }, (_, i) => hw * (1.02 + 0.06 * Math.sin(i * 0.7)));
		const w2 = Array.from({ length: n }, () => hw * 0.76);
		const w3 = Array.from({ length: n }, () => hw * 0.44);
		const w4 = Array.from({ length: n }, () => hw * 0.18);

		water.push({ points: ribbonPoly(riverSmooth, norms, w0.map((v) => -v), w0), fill: bankCol, opacity: 0.82 });
		water.push({ points: ribbonPoly(riverSmooth, norms, w1.map((v) => -v), w1), fill: deepCol });
		water.push({ points: ribbonPoly(riverSmooth, norms, w2.map((v) => -v), w2), fill: midCol });
		water.push({ points: ribbonPoly(riverSmooth, norms, w3.map((v) => -v - 1.5), w3.map((v) => v - 1.5)), fill: litCol });
		water.push({ points: ribbonPoly(riverSmooth, norms, w4.map((v) => -v - 2.5), w4.map((v) => v - 2.5)), fill: hiCol, opacity: 0.85 });
	}

	// 5. Dense, Full-Canopy-Aware, Vagabond-Pocket-Aware Y-Sorted WebP Tree/Prop Scatter
	const treeScale = (R / 76) * 0.48;
	const step = 33 * (R / 76);
	const gx0 = Math.min(...mapGlades.map((g) => g.x));
	const gx1 = Math.max(...mapGlades.map((g) => g.x));
	const gy0 = Math.min(...mapGlades.map((g) => g.y));
	const gy1 = Math.max(...mapGlades.map((g) => g.y));

	const canopyClear = (x: number, y: number, tw: number, th: number, fy: number, prop: boolean) => {
		const topY = y - th * fy;
		const pts: Pt[] = prop
			? [
					{ x, y },
					{ x, y: y - th * 0.4 },
					{ x: x - tw * 0.28, y: y - th * 0.35 },
					{ x: x + tw * 0.28, y: y - th * 0.35 }
				]
			: [
					{ x, y },
					{ x, y: y - th * 0.36 },
					{ x, y: topY + th * 0.16 },
					{ x: x - tw * 0.3, y: y - th * 0.52 },
					{ x: x + tw * 0.3, y: y - th * 0.52 }
				];
		const gPad = prop ? 4 : 6;
		const pPad = pathHw + (prop ? 5 : 6.5);
		for (const p of pts) {
			for (const g of mapGlades) {
				if (Math.hypot(p.x - g.x, p.y - g.y) < R + gPad) return false;
			}
			for (const sp of pathSplines) {
				if (distPtPolyline(p.x, p.y, sp) < pPad) return false;
			}
		}
		if (riverSmooth.length > 0) {
			const rPad = R * 0.26;
			for (let k = 0; k < 3; k++) {
				if (distPtPolyline(pts[k].x, pts[k].y, riverSmooth) < rPad) return false;
			}
		}
		if (lakePoly.length > 0) {
			const lPad = R * 0.16;
			for (let k = 0; k < 3; k++) {
				if (pointInPoly(pts[k].x, pts[k].y, lakePoly)) return false;
				if (distPtPolyline(pts[k].x, pts[k].y, lakePoly) < lPad) return false;
			}
		}
		return true;
	};

	const placed: { footY: number; cx: number; stamp: TreeStamp }[] = [];
	const cols = Math.ceil(box.w / step) + 1;
	const rows = Math.ceil(box.h / step) + 1;
	const vagPad = 34 * (R / 76);

	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < cols; c++) {
			const x = box.x + c * step + (r % 2) * (step * 0.48) + (rnd() - 0.5) * step * 0.65;
			const y = box.y + r * step + (rnd() - 0.5) * step * 0.65;
			const inInterior = x >= gx0 - 30 && x <= gx1 + 30 && y >= gy0 - 30 && y <= gy1 + 30;

			// Keep a cozy open pocket around each playable Vagabond forest center
			let nearVag = false;
			for (const f of board.forests) {
				if (Math.hypot(x - f.x, y - f.y) < vagPad) {
					nearVag = true;
					break;
				}
			}
			if (nearVag) continue;
			if (inInterior && rnd() < 0.1) continue;

			const nearWater =
				(riverSmooth.length > 0 && distPtPolyline(x, y, riverSmooth) < R * 1.15) ||
				(lakePoly.length > 0 && distPtPolyline(x, y, lakePoly) < R * 1.25);

			let ename: string;
			let sc: number;
			if (rnd() < (inInterior ? 0.2 : 0.12)) {
				ename = weightedChoice(cfg.props, rnd);
				sc = treeScale * (0.76 + rnd() * 0.28);
			} else {
				const pool = nearWater && rnd() < 0.7 ? cfg.riverTrees : cfg.trees;
				ename = weightedChoice(pool, rnd);
				sc = treeScale * (0.78 + rnd() * (inInterior ? 0.28 : 0.38));
			}

			let meta = ELEM_META[ename];
			let tw = meta.w * sc;
			let th = meta.h * sc;
			if (!canopyClear(x, y, tw, th, meta.fy, meta.prop)) {
				if (!meta.prop && canopyClear(x, y, tw * 0.76, th * 0.76, meta.fy, false)) {
					sc *= 0.76;
					tw *= 0.76;
					th *= 0.76;
				} else {
					ename = weightedChoice(cfg.props, rnd);
					meta = ELEM_META[ename];
					sc = treeScale * (0.72 + rnd() * 0.2);
					tw = meta.w * sc;
					th = meta.h * sc;
					if (!canopyClear(x, y, tw, th, meta.fy, true)) continue;
				}
			}

			const minSep = (meta.prop ? 17 : 23) * (R / 76);
			let clash = false;
			for (let k = placed.length - 1; k >= 0; k--) {
				if (Math.abs(placed[k].footY - y) > minSep * 2) continue;
				if (Math.hypot(placed[k].cx - x, placed[k].footY - y) < minSep) {
					clash = true;
					break;
				}
			}
			if (clash) continue;

			placed.push({
				footY: y,
				cx: x,
				stamp: {
					href: `${PX}/elements/${ename}.webp`,
					x: x - tw / 2,
					y: y - th * meta.fy,
					w: tw,
					h: th,
					flip: rnd() < 0.5,
					cx: x
				}
			});
		}
	}

	placed.sort((a, b) => a.footY - b.footY);

	return {
		groundBase: cfg.groundBase,
		box,
		patches,
		paths,
		clearings,
		water,
		lilies,
		stamps: placed.map((p) => p.stamp),
		pathMids,
		clearingOuterFill: cfg.clearingOuter,
		clearingMidFill: cfg.clearingMid,
		clearingSunFill: cfg.clearingSun
	};
}
