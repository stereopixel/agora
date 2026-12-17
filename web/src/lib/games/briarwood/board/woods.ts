/**
 * Where the painted woods' parts go for a map, from its glades at the shape the screen gave
 * them (`shape.ts`): footpaths and the river as ribbons, a clearing at each glade, and scenery
 * scattered clear of them, drawn back to front. Pure and deterministic; the same glades give
 * the same woods.
 */
import { hashStr, mulberry32, type Pt } from '#lib/games/svg.js';
import { R } from '../board.logic.js';
import type { Board } from '../data.js';
import {
	buildLakePoly,
	buildPathSpline,
	catmullRom,
	distPtPolyline,
	extractRiverChain,
	normalsOf,
	pointInPoly,
	ribbonPoly
} from './geometry.js';
import { extent } from './shape.js';
import { SCENERY, U, type Scenery } from './woodsArt.js';

export interface Stamp {
	name: Scenery;
	/** The foot, in board units. */
	x: number;
	y: number;
	flip: boolean;
	/** Size multiplier on the painted size. */
	scale: number;
}

export interface Woods {
	box: { x: number; y: number; w: number; h: number };
	paths: string[];
	river: string | null;
	lake: string | null;
	clearings: { index: number; x: number; y: number; slots: number }[];
	stamps: Stamp[];
	/** The middle of each path (`a-b`, a < b). */
	pathMids: Map<string, Pt>;
}

const PATH_HW = R * 0.16;
const RIVER_HW = R * 0.2;

/** What grows where, by weight: the snow board keeps to evergreens, birch and stone. */
const POOLS: Record<string, [Scenery, number][]> = {
	standard: [
		['oak', 24],
		['maple', 18],
		['birch', 16],
		['firs', 14],
		['bush', 16],
		['boulder', 12]
	],
	frost: [
		['firs', 52],
		['birch', 14],
		['bush', 12],
		['boulder', 22]
	],
	lake: [
		['willow', 26],
		['oak', 30],
		['maple', 10],
		['birch', 12],
		['bush', 22],
		['boulder', 10]
	],
	mountain: [
		['pine', 40],
		['firs', 22],
		['crag', 20],
		['boulder', 18],
		['bush', 8]
	]
};

function pick(pool: [Scenery, number][], rnd: () => number): Scenery {
	let r = rnd() * pool.reduce((s, [, w]) => s + w, 0);
	for (const [k, w] of pool) if ((r -= w) <= 0) return k;
	return pool[pool.length - 1][0];
}

/** `burrow`: the glade after the map's is the Duchy's Burrow, off the map (no clearing or woods). */
export function buildWoods(board: Board, burrow = false): Woods {
	const glades = burrow ? board.glades.slice(0, -1) : board.glades;
	const e = extent({ ...board, glades });
	const pad = R * 2.2;
	const box = { x: e.x - pad, y: e.y - pad, w: e.w + pad * 2, h: e.h + pad * 2 };
	const rnd = mulberry32(hashStr(`${board.id}:${Math.round(e.w)}x${Math.round(e.h)}`));

	const splines: Pt[][] = [];
	const pathMids = new Map<string, Pt>();
	const paths = board.paths.map(([a, b], i) => {
		const sp = buildPathSpline(glades[a], glades[b], i * 73 + 11);
		splines.push(sp);
		pathMids.set(`${Math.min(a, b)}-${Math.max(a, b)}`, sp[Math.floor(sp.length / 2)]);
		const w = sp.map(() => PATH_HW);
		return ribbonPoly(
			sp,
			normalsOf(sp),
			w.map((v) => -v),
			w
		);
	});

	let riverLine: Pt[] = [];
	let river: string | null = null;
	// the lake map's `rivers` are the links between the lake's own glades: it has a lake, not a river
	if (board.rivers.length && !board.lake?.length) {
		riverLine = catmullRom(extractRiverChain(board), 8);
		const w = riverLine.map(() => RIVER_HW);
		river = ribbonPoly(
			riverLine,
			normalsOf(riverLine),
			w.map((v) => -v),
			w
		);
	}

	const lakePts = buildLakePoly(board);
	const lake = lakePts.length ? lakePts.map((p) => `${p.x},${p.y}`).join(' ') : null;

	/** Whether a sprite standing at (x, y), `h` tall, keeps its height off glades, paths and water. */
	const clear = (x: number, y: number, h: number) => {
		for (const t of [0, 0.25, 0.5, 0.75]) {
			const py = y - t * h;
			if (glades.some((g) => Math.hypot(x - g.x, py - g.y) < 1.12 * R)) return false;
			if (splines.some((s) => distPtPolyline(x, py, s) < PATH_HW + 12)) return false;
			if (riverLine.length && distPtPolyline(x, py, riverLine) < RIVER_HW + 12) return false;
			if (
				lakePts.length &&
				(pointInPoly(x, py, lakePts) || distPtPolyline(x, py, lakePts) < R * 0.3)
			)
				return false;
		}
		return true;
	};

	const pool = POOLS[board.id] ?? POOLS.standard;
	const open = 34 * (R / 76); // the Vagabond's forests stay open
	const step = R * 0.5;
	const placed: Stamp[] = [];
	for (let y = box.y; y < box.y + box.h + R * 0.5; y += step) {
		for (let x = box.x; x < box.x + box.w; x += step) {
			const px = x + (rnd() - 0.5) * step * 0.9;
			const py = y + (rnd() - 0.5) * step * 0.9;
			if (board.forests.some((f) => Math.hypot(px - f.x, py - f.y) < open)) continue;
			const name = pick(pool, rnd);
			const scale = 0.85 + rnd() * 0.3;
			const flip = rnd() < 0.5;
			if (!clear(px, py, SCENERY[name].h * U * scale)) continue;
			if (placed.some((s) => Math.hypot(px - s.x, py - s.y) < 0.5 * R)) continue;
			placed.push({ name, x: px, y: py, flip, scale });
		}
	}
	placed.sort((a, b) => a.y - b.y);

	return {
		box,
		paths,
		river,
		lake,
		clearings: glades.map((g) => ({ index: g.index, x: g.x, y: g.y, slots: g.slots })),
		stamps: placed,
		pathMids
	};
}
