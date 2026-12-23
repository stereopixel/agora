/**
 * The engine's map as this table draws it: laid out for the box the screen gives it. The glades
 * are spread to fill that box edge to edge whatever its shape, then eased apart until none is
 * crowded by another or by a path passing it. Their joins never change: a layout in which paths
 * would cross that don't on the printed map is not used. Pure and deterministic.
 */
import type { Pt } from '#lib/games/svg.js';
import { R } from '../board.logic.js';
import type { Board } from '../data.js';
import { crosses, distPtSeg } from './geometry.js';

/** From a glade's centre to the furthest thing drawn round it (its flag). */
export const MARGIN = R + 32;
/** Radius of a forest's own open ground (the Vagabond stands there). */
export const FOREST_R = 58;

/** The least room between two glades' centres, and between a glade and a path passing it. */
const APART = R * 2.9;
const PASSING = R * 1.45;

/** The box the glades and what stands round them take. */
export function extent(board: Board) {
	const xs = board.glades.map((g) => g.x);
	const ys = board.glades.map((g) => g.y);
	const x = Math.min(...xs) - MARGIN;
	const y = Math.min(...ys) - MARGIN;
	return { x, y, w: Math.max(...xs) + MARGIN - x, h: Math.max(...ys) + MARGIN - y };
}

/** Pairs of paths that cross away from their ends, as `i:j` keys. */
export function crossings(at: Pt[], paths: readonly (readonly [number, number])[]): Set<string> {
	const out = new Set<string>();
	paths.forEach(([a, b], i) => {
		for (let j = 0; j < i; j++) {
			const [c, d] = paths[j];
			if (a === c || a === d || b === c || b === d) continue;
			if (crosses(at[a], at[b], at[c], at[d])) out.add(`${j}:${i}`);
		}
	});
	return out;
}

/** How roomy a layout is: 1 or more when every glade has the room it needs. */
function room(at: Pt[], paths: readonly (readonly [number, number])[]): number {
	let least = Infinity;
	at.forEach((p, i) => {
		for (let j = 0; j < i; j++)
			least = Math.min(least, Math.hypot(p.x - at[j].x, p.y - at[j].y) / APART);
		for (const [a, b] of paths)
			if (a !== i && b !== i) least = Math.min(least, distPtSeg(p.x, p.y, at[a], at[b]) / PASSING);
	});
	return least;
}

/** The glades spread over a box `w` by `h` and eased apart, clear of `corner` (the piles). */
function lay(
	raw: Pt[],
	paths: readonly (readonly [number, number])[],
	w: number,
	h: number,
	corner: { w: number; h: number }
): Pt[] {
	const xs = raw.map((p) => p.x);
	const ys = raw.map((p) => p.y);
	const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
	const [iw, ih] = [w - 2 * MARGIN, h - 2 * MARGIN];
	const home = raw.map((p) => ({
		x: MARGIN + ((p.x - x0) / (Math.max(...xs) - x0 || 1)) * iw,
		y: MARGIN + ((p.y - y0) / (Math.max(...ys) - y0 || 1)) * ih
	}));
	const at = home.map((p) => ({ ...p }));
	const keepIn = (p: Pt) => {
		p.x = Math.max(MARGIN, Math.min(w - MARGIN, p.x));
		p.y = Math.max(MARGIN, Math.min(h - MARGIN, p.y));
		// out of the corner the piles sit in, by the shorter way
		const dx = p.x - corner.w;
		const dy = p.y - corner.h;
		const near = Math.hypot(Math.max(0, dx), Math.max(0, dy));
		if (corner.w && near < MARGIN) {
			if (MARGIN - dx < MARGIN - dy) p.x = corner.w + MARGIN;
			else p.y = corner.h + MARGIN;
		}
	};
	const push = (p: Pt, from: Pt, by: number, share: number) => {
		const d = Math.hypot(p.x - from.x, p.y - from.y) || 1;
		p.x += ((p.x - from.x) / d) * by * share;
		p.y += ((p.y - from.y) / d) * by * share;
	};
	for (let k = 0; k < 160; k++) {
		at.forEach((p, i) => {
			for (let j = 0; j < i; j++) {
				const q = at[j];
				const short = APART * 1.08 - Math.hypot(p.x - q.x, p.y - q.y);
				if (short <= 0) continue;
				push(p, { ...q }, short, 0.25);
				push(q, { ...p }, short, 0.25);
			}
			for (const [a, b] of paths) {
				if (a === i || b === i) continue;
				const [s, e] = [at[a], at[b]];
				const short = PASSING * 1.08 - distPtSeg(p.x, p.y, s, e);
				if (short <= 0) continue;
				const l2 = (e.x - s.x) ** 2 + (e.y - s.y) ** 2 || 1;
				const t = Math.max(
					0,
					Math.min(1, ((p.x - s.x) * (e.x - s.x) + (p.y - s.y) * (e.y - s.y)) / l2)
				);
				const foot = { x: s.x + t * (e.x - s.x), y: s.y + t * (e.y - s.y) };
				const was = { ...p };
				push(p, foot, short, 0.3);
				const [ox, oy] = [(p.x - was.x) * 0.5, (p.y - was.y) * 0.5];
				for (const [q, share] of [
					[s, 1 - t],
					[e, t]
				] as const) {
					q.x -= ox * share;
					q.y -= oy * share;
				}
			}
			p.x += (home[i].x - p.x) * 0.02;
			p.y += (home[i].y - p.y) * 0.02;
		});
		at.forEach(keepIn);
	}
	return at;
}

/**
 * `board` laid out for a stage of `area` pixels, as large as its glades fit. `corner`: pixels at
 * the stage's top left something else sits in. The result fills a box of exactly the stage's shape.
 */
export function shapeBoard(
	board: Board,
	area?: { w: number; h: number } | null,
	corner = { w: 0, h: 0 }
): Board {
	const raw = board.glades;
	const e = extent(board);
	const px = area && area.w > 0 && area.h > 0 ? area : { w: e.w, h: e.h };
	const aspect = px.w / px.h;
	const want = [...crossings(raw, board.paths)].sort().join();
	let best: { at: Pt[]; w: number; h: number; room: number } | null = null;
	// from the closest view (the largest glades) outwards, the first with room for everything
	for (let area1 = 1.3e6; area1 < 9e6; area1 *= 1.06) {
		const h = Math.sqrt(area1 / aspect);
		const w = h * aspect;
		if (Math.min(w, h) < 4.4 * MARGIN) continue;
		const k = h / px.h;
		const at = lay(raw, board.paths, w, h, { w: corner.w * k, h: corner.h * k });
		if ([...crossings(at, board.paths)].sort().join() !== want) continue;
		const r = room(at, board.paths);
		if (!best || r > best.room) best = { at, w, h, room: r };
		if (r >= 1) break;
	}
	const at = best?.at ?? raw;
	/** A forest stands in the middle of its glades, off the paths and glades round it. */
	const forests = board.forests.map((f) => {
		const ring = f.glades.map((g) => ({ raw: raw[g], at: at[g] }));
		const n = ring.length || 1;
		const p = {
			x: ring.reduce((s, q) => s + q.at.x, 0) / n,
			y: ring.reduce((s, q) => s + q.at.y, 0) / n
		};
		for (let k = 0; k < 60; k++) {
			for (const g of at) {
				const d = Math.hypot(p.x - g.x, p.y - g.y) || 1;
				const short = R + FOREST_R + 16 - d;
				if (short > 0) {
					p.x += ((p.x - g.x) / d) * short * 0.4;
					p.y += ((p.y - g.y) / d) * short * 0.4;
				}
			}
			for (const [a, b] of board.paths) {
				const [s, t] = [at[a], at[b]];
				const len = Math.hypot(t.x - s.x, t.y - s.y) || 1;
				const short = FOREST_R + R * 0.3 - distPtSeg(p.x, p.y, s, t);
				if (short <= 0) continue;
				const side = Math.sign((t.x - s.x) * (p.y - s.y) - (t.y - s.y) * (p.x - s.x)) || 1;
				p.x += (-(t.y - s.y) / len) * side * short * 0.4;
				p.y += ((t.x - s.x) / len) * side * short * 0.4;
			}
		}
		return { ...f, ...p };
	});
	return { ...board, glades: raw.map((g, i) => ({ ...g, ...at[i] })), forests };
}

/**
 * The Burrow (UW0.3) as one more glade, below the middle of the map, at the index after the
 * map's. It has no paths: tunnels link it, and `PaintedWoods` draws those. Added before the map
 * is laid out, so it gets room like any glade.
 */
export function withBurrow(board: Board): Board {
	const g = board.glades;
	const xs = g.map((p) => p.x);
	const at = {
		index: g.length,
		x: (Math.min(...xs) + Math.max(...xs)) / 2,
		y: Math.max(...g.map((p) => p.y)) + 150,
		suit: null,
		slots: 0,
		ruin: false,
		neighbours: [],
		forests: []
	};
	return { ...board, glades: [...g, at] };
}
