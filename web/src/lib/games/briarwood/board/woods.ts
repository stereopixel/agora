/**
 * Where the painted woods' parts go for a map, from its glades as the screen lays them out
 * (`shape.ts`): the river or lake, footpaths routed clear of it and of glades they pass, bridges
 * where they must cross, and scenery filling everything the screen shows. A tree is placed only
 * where the whole of it, crown and all, stands off every path, glade and shore. Pure and
 * deterministic; a plant's place depends on its own spot, so a wider box adds plants at the edges
 * and moves none.
 */
import { hashStr, mulberry32, type Pt } from '#lib/games/svg.js';
import { R } from '../board.logic.js';
import type { Board } from '../data.js';
import {
	bowed,
	buildLakePoly,
	catmullRom,
	distPtPolyline,
	meetings,
	normalsOf,
	pointInPoly,
	ribbonPoly,
	riverChain
} from './geometry.js';
import { extent, FOREST_R } from './shape.js';
import { SCENERY, U, type Scenery } from './woodsArt.js';

export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}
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
	/** Each path as a ribbon, and its middle line. */
	paths: string[];
	lines: Pt[][];
	river: string | null;
	riverLine: Pt[];
	lake: string | null;
	bridges: { x: number; y: number; angle: number; length: number }[];
	clearings: { index: number; x: number; y: number; slots: number }[];
	stamps: Stamp[];
	/** The middle of each path (`a-b`, a < b). */
	pathMids: Map<string, Pt>;
}

export const PATH_HW = R * 0.15;
export const RIVER_HW = R * 0.24;
/** The length a bend is measured against at most. */
const BOW = R * 5;
/** Ground kept clear round a glade: its ring, flag and number. */
const GLADE_CLEAR = R + 18;

/** What grows where, by weight: tall things, then what fills the gaps between them. */
const TALL: Record<string, [Scenery, number][]> = {
	standard: [
		['oak', 30],
		['maple', 20],
		['birch', 18],
		['firs', 24]
	],
	frost: [
		['firs', 78],
		['birch', 22]
	],
	lake: [
		['willow', 34],
		['oak', 36],
		['maple', 12],
		['birch', 18]
	],
	mountain: [
		['pine', 48],
		['firs', 26],
		['crag', 26]
	]
};
const LOW: [Scenery, number][] = [
	['bush', 80],
	['boulder', 20]
];

function pick(pool: [Scenery, number][], r: number): Scenery {
	let left = r * pool.reduce((s, [, w]) => s + w, 0);
	for (const [k, w] of pool) if ((left -= w) <= 0) return k;
	return pool[pool.length - 1][0];
}

/** Half a plant's width at `t` of its height (0 foot, 1 top), as a share of its painted width. */
export const HALF: Record<Scenery, (t: number) => number> = {
	oak: (t) => (t < 0.2 ? 0.15 : t > 0.85 ? 0.32 : 0.48),
	maple: (t) => (t < 0.2 ? 0.15 : t > 0.85 ? 0.28 : 0.46),
	birch: (t) => (t < 0.2 ? 0.12 : t > 0.85 ? 0.28 : 0.44),
	willow: (t) => (t > 0.85 ? 0.34 : 0.48),
	firs: (t) => 0.5 - 0.38 * t,
	pine: (t) => 0.5 - 0.4 * t,
	crag: (t) => 0.5 - 0.3 * t,
	bush: () => 0.46,
	boulder: () => 0.46
};

/** The ground things may not cover, as a grid of small cells. */
class Clear {
	private readonly cell = 11;
	private readonly cols: number;
	private readonly rows: number;
	private readonly taken: Uint8Array;
	constructor(private readonly box: Box) {
		this.cols = Math.ceil(box.w / this.cell) + 1;
		this.rows = Math.ceil(box.h / this.cell) + 1;
		this.taken = new Uint8Array(this.cols * this.rows);
	}
	disc(p: Pt, r: number) {
		const { cell, box } = this;
		const c0 = Math.max(0, Math.floor((p.x - r - box.x) / cell));
		const c1 = Math.min(this.cols - 1, Math.ceil((p.x + r - box.x) / cell));
		const r0 = Math.max(0, Math.floor((p.y - r - box.y) / cell));
		const r1 = Math.min(this.rows - 1, Math.ceil((p.y + r - box.y) / cell));
		for (let j = r0; j <= r1; j++)
			for (let i = c0; i <= c1; i++)
				if (Math.hypot(box.x + i * cell - p.x, box.y + j * cell - p.y) <= r)
					this.taken[j * this.cols + i] = 1;
	}
	along(line: Pt[], r: number) {
		for (let i = 0; i < line.length - 1; i++) {
			const [a, b] = [line[i], line[i + 1]];
			const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / this.cell));
			for (let k = 0; k <= n; k++)
				this.disc({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }, r);
		}
	}
	inside(poly: Pt[]) {
		for (let j = 0; j < this.rows; j++)
			for (let i = 0; i < this.cols; i++)
				if (pointInPoly(this.box.x + i * this.cell, this.box.y + j * this.cell, poly))
					this.taken[j * this.cols + i] = 1;
	}
	free(x: number, y: number) {
		const i = Math.round((x - this.box.x) / this.cell);
		const j = Math.round((y - this.box.y) / this.cell);
		return i < 0 || j < 0 || i >= this.cols || j >= this.rows || !this.taken[j * this.cols + i];
	}
}

/** Whether all of a plant standing at (`x`, `y`) is over free ground. */
export function standsClear(
	name: Scenery,
	x: number,
	y: number,
	scale: number,
	free: (x: number, y: number) => boolean
): boolean {
	const h = SCENERY[name].h * U * scale;
	const w = SCENERY[name].w * U * scale;
	const rows = Math.max(4, Math.ceil(h / 16));
	for (let k = 0; k <= rows; k++) {
		const t = k / rows;
		const half = HALF[name](t) * w;
		for (let s = -2; s <= 2; s++) if (!free(x + (half * s) / 2, y - t * h)) return false;
	}
	return true;
}

/** The river through its glades, running off the map at both ends by the clearest way. */
function riverOf(board: Board): Pt[] {
	const chain = riverChain(board).map((i) => board.glades[i]);
	if (chain.length < 2) return [];
	const lines = board.paths.map(([a, b]) => [board.glades[a], board.glades[b]]);
	const cost = (line: Pt[], own: Pt[]) => {
		let sum = 0;
		for (const p of line) {
			if (own.some((g) => Math.hypot(p.x - g.x, p.y - g.y) < 1.25 * R)) continue;
			for (const g of board.glades)
				if (!own.includes(g)) sum += Math.max(0, 1.6 * R - Math.hypot(p.x - g.x, p.y - g.y)) * 6;
			for (const l of lines) sum += Math.max(0, 0.75 * R - distPtPolyline(p.x, p.y, l));
		}
		return sum;
	};
	const least = (options: Pt[][], own: Pt[]) =>
		options.reduce((a, b) => (cost(b, own) < cost(a, own) ? b : a));
	const mouth = (end: Pt, next: Pt) => {
		const on = Math.atan2(end.y - next.y, end.x - next.x);
		return least(
			[0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2].map((turn) => {
				const far = {
					x: end.x + Math.cos(on + turn) * R * 26,
					y: end.y + Math.sin(on + turn) * R * 26
				};
				return Array.from({ length: 16 }, (_, k) => ({
					x: end.x + ((far.x - end.x) * k) / 15,
					y: end.y + ((far.y - end.y) * k) / 15
				}));
			}),
			[end]
		);
	};
	const out = [...mouth(chain[0], chain[1]).slice(1).reverse()];
	chain.forEach((g, i) => {
		out.push({ x: g.x, y: g.y });
		const next = chain[i + 1];
		if (!next) return;
		const reach = least(
			[0.1, -0.1, 0.16, -0.16, 0.24, -0.24, 0.04].map((b) => bowed(g, next, b, 0, BOW)),
			[g, next]
		);
		out.push(reach[10], reach[14], reach[18]);
	});
	out.push(...mouth(chain[chain.length - 1], chain[chain.length - 2]).slice(1));
	return catmullRom(out, 4);
}

/** Each path bowed the way that keeps it off water, other glades, forests and other paths. */
function routes(board: Board, glades: Board['glades'], water: Pt[], lake: Pt[]): Pt[][] {
	const e0 = extent({ ...board, glades });
	const open = (p: Pt) => glades.every((g) => Math.hypot(p.x - g.x, p.y - g.y) > 1.05 * R);
	const done: Pt[][] = [];
	board.paths.forEach(([a, b], i) => {
		const [s, e] = [glades[a], glades[b]];
		const rnd = mulberry32(i * 73 + 11);
		const lean = rnd() < 0.5 ? 1 : -1;
		const sway = (rnd() - 0.5) * 0.05;
		const cost = (line: Pt[], bend: number) => {
			let sum = Math.abs(bend) * 260;
			for (const l of done) sum += meetings(line, l).filter(open).length * 4000;
			for (const p of line) {
				if (Math.min(Math.hypot(p.x - s.x, p.y - s.y), Math.hypot(p.x - e.x, p.y - e.y)) < 1.15 * R)
					continue;
				const out = Math.max(e0.x - p.x, p.x - e0.x - e0.w, e0.y - p.y, p.y - e0.y - e0.h);
				sum += Math.max(0, out + PATH_HW + 14) * 20;
				for (const g of glades)
					if (g !== s && g !== e)
						sum += Math.max(0, 1.4 * R - Math.hypot(p.x - g.x, p.y - g.y)) * 8;
				for (const f of board.forests)
					sum += Math.max(0, FOREST_R + PATH_HW + 6 - Math.hypot(p.x - f.x, p.y - f.y)) * 2;
				if (water.length)
					sum += Math.max(0, RIVER_HW + PATH_HW + 26 - distPtPolyline(p.x, p.y, water)) * 2;
				if (lake.length)
					sum += pointInPoly(p.x, p.y, lake)
						? 200
						: Math.max(0, PATH_HW + 26 - distPtPolyline(p.x, p.y, lake)) * 3;
				for (const l of done) sum += Math.max(0, 0.5 * R - distPtPolyline(p.x, p.y, l));
			}
			return sum;
		};
		let best = bowed(s, e, 0.05 * lean, sway, BOW);
		let least = cost(best, 0.05);
		for (const m of [0, 0.1, 0.16, 0.22, 0.3, 0.4])
			for (const bend of [m * lean, -m * lean]) {
				const line = bowed(s, e, bend, sway, BOW);
				const c = cost(line, bend);
				if (c < least) [best, least] = [line, c];
			}
		done.push(best);
	});
	return done;
}

/** A ribbon along `line` whose edges wander a little, as worn ground and banks do. */
function worn(line: Pt[], half: number, seed: number, wander: number) {
	const rnd = mulberry32(seed);
	const edge = () => {
		let at = 0;
		return line.map(() => half * (1 + (at = at * 0.6 + (rnd() - 0.5) * wander)));
	};
	return ribbonPoly(
		line,
		normalsOf(line),
		edge().map((v) => -v),
		edge()
	);
}

/** `burrow`: the last glade is the Duchy's Burrow, off the map. `shown`: what the screen shows. */
export function buildWoods(board: Board, burrow = false, shown?: Box): Woods {
	const glades = burrow ? board.glades.slice(0, -1) : board.glades;
	const v = shown ?? extent(board);
	// tall trees just below the edge still reach into it
	const box = { x: v.x - R, y: v.y - R * 0.5, w: v.w + 2 * R, h: v.h + 2.2 * R };

	const lakePts = buildLakePoly(board);
	// the lake map's `rivers` are the links between the lake's own glades: it has a lake, not a river
	const riverLine = lakePts.length ? [] : riverOf({ ...board, glades });
	const lines = routes(board, glades, riverLine, lakePts);

	const bridges = lines.flatMap((line) =>
		(riverLine.length ? meetings(line, riverLine) : [])
			.filter((m) => glades.every((g) => Math.hypot(m.x - g.x, m.y - g.y) > 1.05 * R))
			.map((m) => ({ ...m, length: RIVER_HW * 2 + 34 }))
	);

	const ground = new Clear(box);
	for (const g of glades) ground.disc(g, GLADE_CLEAR);
	if (burrow) ground.disc(board.glades[board.glades.length - 1], R * 0.95);
	for (const f of board.forests) ground.disc(f, FOREST_R * 0.8);
	for (const l of lines) ground.along(l, PATH_HW + 9);
	if (riverLine.length) {
		const near = riverLine.filter(
			(p) =>
				p.x > box.x - 400 &&
				p.x < box.x + box.w + 400 &&
				p.y > box.y - 400 &&
				p.y < box.y + box.h + 400
		);
		ground.along(near, RIVER_HW + 12);
	}
	if (lakePts.length) {
		ground.inside(lakePts);
		ground.along([...lakePts, lakePts[0]], 16);
	}
	const free = (x: number, y: number) => ground.free(x, y);

	const salt = hashStr(board.id);
	/** Four rolls of the dice belonging to one cell of one pass. */
	const dice = (i: number, j: number, pass: number) => {
		const rnd = mulberry32(
			salt ^ Math.imul(i + 911, 73856093) ^ Math.imul(j + 577, 19349663) ^ pass
		);
		rnd();
		return [rnd(), rnd(), rnd(), rnd(), rnd()];
	};
	const tall = TALL[board.id] ?? TALL.standard;
	/** The kind a grove is mostly made of: the nearest of a loose lattice of grove hearts. */
	const grove = (x: number, y: number): Scenery => {
		const side = R * 4.2;
		let near = Infinity;
		let kind = tall[0][0];
		const [ci, cj] = [Math.floor(x / side), Math.floor(y / side)];
		for (let i = ci - 1; i <= ci + 1; i++)
			for (let j = cj - 1; j <= cj + 1; j++) {
				const [a, b, c] = dice(i, j, 97);
				const d = Math.hypot(x - (i + a) * side, y - (j + b) * side);
				if (d < near) [near, kind] = [d, pick(tall, c)];
			}
		return kind;
	};

	const placed: (Stamp & { r: number })[] = [];
	const scatter = (
		pass: number,
		step: number,
		apart: number,
		what: (x: number, y: number, d: number[]) => { name: Scenery; scale: number }
	) => {
		for (let j = Math.floor(box.y / step); j * step < box.y + box.h; j++)
			for (let i = Math.floor(box.x / step); i * step < box.x + box.w; i++) {
				const d = dice(i, j, pass);
				const x = (i + d[0]) * step;
				const y = (j + d[1]) * step;
				const p = what(x, y, d);
				const r = apart * p.scale;
				if (placed.some((s) => Math.hypot(x - s.x, (y - s.y) * 1.25) < r + s.r)) continue;
				if (!standsClear(p.name, x, y, p.scale, free)) continue;
				placed.push({ ...p, x, y, flip: d[2] < 0.5, r });
			}
	};
	const tree = (from: number, to: number) => (x: number, y: number, d: number[]) => ({
		name: d[3] < 0.72 ? grove(x, y) : pick(tall, d[4]),
		scale: from + d[2] * (to - from)
	});
	scatter(1, R * 0.5, R * 0.3, tree(0.85, 1.1));
	scatter(2, R * 0.42, R * 0.3, tree(0.58, 0.78));
	scatter(4, R * 0.36, R * 0.3, tree(0.44, 0.52));
	scatter(3, R * 0.36, R * 0.3, (_x, _y, d) => ({
		name: pick(LOW, d[3]),
		scale: 0.6 + d[2] * 0.35
	}));
	placed.sort((a, b) => a.y - b.y);

	const mid = new Map<string, Pt>();
	board.paths.forEach(([a, b], i) =>
		mid.set(`${Math.min(a, b)}-${Math.max(a, b)}`, lines[i][Math.floor(lines[i].length / 2)])
	);
	return {
		paths: lines.map((l, i) => worn(l, PATH_HW, i * 31 + 7, 0.22)),
		lines,
		river: riverLine.length ? worn(riverLine, RIVER_HW, 5, 0.12) : null,
		riverLine,
		lake: lakePts.length ? lakePts.map((p) => `${p.x},${p.y}`).join(' ') : null,
		bridges,
		clearings: glades.map((g) => ({ index: g.index, x: g.x, y: g.y, slots: g.slots })),
		stamps: placed.map(({ name, x, y, flip, scale }) => ({ name, x, y, flip, scale })),
		pathMids: mid
	};
}
