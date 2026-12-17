/**
 * Where everything in Quayside's canal town stands, for the painted town (`PaintedTown.svelte`).
 *
 * The town is built from a few solid pieces that meet cleanly:
 * - cobbled lanes fill everything north of the quay;
 * - each quarter is one raised stone plinth (its top holds the lots and gardens, its brick face
 *   shows below it and it throws one shadow on the lane);
 * - in the wide layout, the town square and the park are plinths of the same kind;
 * - the brick quay runs along the bottom, then the quay wall and the harbour water.
 *
 * Reflows the 6 quarters across 3 topologies by the usable stage aspect:
 * - `'wide'`   (aspect ≥ 1.24): 4×2 blocks (6 quarters, the town square and the park);
 * - `'medium'` (0.78 ≤ aspect < 1.24): 3×2 quarters;
 * - `'tall'`   (aspect < 0.78): 2×3 quarters.
 * Lane widths and side margins adapt inside each topology so the town fills the stage. Geometry
 * only, in board units (one lot = 1); props are `townScenery.ts`.
 */
import { MAP } from '#lib/engine/quayside.js';
import { clamp } from '#lib/games/svg.js';
import { scenery, type Stamp } from './townScenery.js';

export type TownMode = 'wide' | 'medium' | 'tall';
export type { Stamp };

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** One raised block: `top` is its walkable top, its brick face hangs `raise` below `top`. */
export interface Plinth {
	kind: 'quarter' | 'plaza' | 'park';
	top: Rect;
}

/** A garden cell on a quarter's plinth, and which of its sides touch another garden. */
export interface Garden extends Rect {
	quarter: number;
	open: { n: boolean; e: boolean; s: boolean; w: boolean };
}

export interface TownLayout {
	mode: TownMode;
	width: number;
	height: number;
	/** How tall a plinth's brick face is. */
	raise: number;
	/** The quay's back edge (where the lanes end), the top of the quay wall, and the water. */
	quayY: number;
	seaY: number;
	waterY: number;
	/** Each lot's top-left on its plinth, for every lot in `MAP.lots`. */
	lotAt: { x: number; y: number }[];
	/** The index in `plinths` of the block each lot stands on (its paving lines up with it). */
	lotPlinth: number[];
	plinths: Plinth[];
	gardens: Garden[];
	plaza: Rect | null;
	park: Rect | null;
	/** Every prop, back to front. */
	stamps: Stamp[];
}

export function pickTownMode(usableAspect: number): TownMode {
	if (usableAspect >= 1.24) return 'wide';
	if (usableAspect >= 0.78) return 'medium';
	return 'tall';
}

const RAISE = 0.3;
const MARGIN_TOP = 0.62;
/** The lane south of the bottom row, the quay, and the quay wall's face. */
const LANE_S = 0.5;
const QUAY = 0.72;
const WALL = 0.26;
/** Water shown below the wall before the stage edge (the canal runs on past it). */
const WATER = 1.15;
/** Everything below the blocks: lane, quay, wall and water. */
const HARBOUR = LANE_S + QUAY + WALL + WATER;

type Spec = { kind: Plinth['kind']; qi: number; gx: number; gy: number; gw: number; gh: number };

/** Lane widths, side margin and where each block sits on the grid, for one topology. */
function grid(mode: TownMode, aspect: number) {
	const q = MAP.quarters.map((d) => ({ w: d.w, h: d.h }));
	const at = (qi: number, gx: number, gy: number): Spec => ({
		kind: 'quarter',
		qi,
		gx,
		gy,
		gw: q[qi].w,
		gh: q[qi].h
	});
	const sy = 1.05;
	if (mode === 'wide') {
		const wantW = aspect * (MARGIN_TOP + 10 + sy + HARBOUR);
		const sx = clamp((wantW - 15 - 0.6) / 3, 0.82, 1.32);
		const c = [0, 4 + sx, 7 + 2 * sx, 11 + 3 * sx];
		const r1 = 5 + sy;
		return {
			sx,
			sy,
			boardW: 15 + 3 * sx,
			boardH: 10 + sy,
			marginX: clamp((wantW - (15 + 3 * sx)) / 2, 0.3, 0.6),
			blocks: [
				at(0, c[0], 0),
				at(1, c[1], 0),
				at(2, c[2], 0),
				at(3, c[3], 0),
				{ kind: 'plaza', qi: -1, gx: c[0], gy: r1, gw: 4, gh: 5 } as Spec,
				at(4, c[1], r1),
				at(5, c[2], r1),
				{ kind: 'park', qi: -1, gx: c[3], gy: r1, gw: 4, gh: 5 } as Spec
			]
		};
	}
	if (mode === 'medium') {
		const wantW = aspect * (MARGIN_TOP + 10 + sy + HARBOUR);
		const sx = clamp((wantW - 11 - 0.6) / 2, 0.84, 1.38);
		const c = [0, 4 + sx, 7 + 2 * sx];
		const r1 = 5 + sy;
		return {
			sx,
			sy,
			boardW: 11 + 2 * sx,
			boardH: 10 + sy,
			marginX: clamp((wantW - (11 + 2 * sx)) / 2, 0.3, 0.56),
			blocks: [
				at(0, c[0], 0),
				at(1, c[1], 0),
				at(2, c[2], 0),
				at(3, c[0], r1),
				at(4, c[1], r1),
				at(5, c[2], r1)
			]
		};
	}
	const wantW = aspect * (MARGIN_TOP + 15 + 2 * sy + HARBOUR);
	const sx = clamp(wantW - 8 - 0.6, 0.82, 1.32);
	const c1 = 4 + sx;
	const r1 = 5 + sy;
	const r2 = 10 + 2 * sy;
	return {
		sx,
		sy,
		boardW: 8 + sx,
		boardH: 15 + 2 * sy,
		marginX: clamp((wantW - (8 + sx)) / 2, 0.3, 0.54),
		blocks: [at(0, 0, 0), at(1, c1, 0), at(2, 0, r1), at(3, c1, r1), at(4, 1, r2), at(5, c1, r2)]
	};
}

function buildTownLayout(mode: TownMode, aspect: number): TownLayout {
	const { sx, sy, boardW, boardH, marginX, blocks } = grid(mode, aspect);
	const width = boardW + marginX * 2;
	const quayY = MARGIN_TOP + boardH + LANE_S;
	const seaY = quayY + QUAY;
	const waterY = seaY + WALL;
	const height = waterY + WATER;

	const lotsOf = new Map<number, Set<string>>();
	for (const l of MAP.lots) {
		const q = MAP.quarters[l.quarter];
		if (!lotsOf.has(l.quarter)) lotsOf.set(l.quarter, new Set());
		lotsOf.get(l.quarter)!.add(`${l.x - q.x},${l.y - q.y}`);
	}

	const plinths: Plinth[] = [];
	const gardens: Garden[] = [];
	/** Each quarter's plinth index. */
	const plinthOf = new Map<number, number>();
	let plaza: Rect | null = null;
	let park: Rect | null = null;
	for (const b of blocks) {
		const top = { x: marginX + b.gx, y: MARGIN_TOP + b.gy - RAISE, w: b.gw, h: b.gh };
		plinths.push({ kind: b.kind, top });
		if (b.kind === 'plaza') plaza = top;
		else if (b.kind === 'park') park = top;
		else {
			plinthOf.set(b.qi, plinths.length - 1);
			const lots = lotsOf.get(b.qi) ?? new Set<string>();
			const garden = (x: number, y: number) =>
				x >= 0 && y >= 0 && x < b.gw && y < b.gh && !lots.has(`${x},${y}`);
			for (let y = 0; y < b.gh; y++)
				for (let x = 0; x < b.gw; x++)
					if (garden(x, y))
						gardens.push({
							x: top.x + x,
							y: top.y + y,
							w: 1,
							h: 1,
							quarter: b.qi,
							open: {
								n: garden(x, y - 1),
								e: garden(x + 1, y),
								s: garden(x, y + 1),
								w: garden(x - 1, y)
							}
						});
		}
	}

	const lotPlinth = MAP.lots.map((l) => plinthOf.get(l.quarter)!);
	const lotAt = MAP.lots.map((l, i) => {
		const q = MAP.quarters[l.quarter];
		const o = plinths[lotPlinth[i]].top;
		return { x: o.x + (l.x - q.x), y: o.y + (l.y - q.y) };
	});

	const stamps = scenery({
		mode,
		width,
		raise: RAISE,
		sx,
		sy,
		plinths,
		gardens,
		plaza,
		park,
		quayY,
		seaY,
		waterY
	});

	return {
		mode,
		width,
		height,
		raise: RAISE,
		quayY,
		seaY,
		waterY,
		lotAt,
		lotPlinth,
		plinths,
		gardens,
		plaza,
		park,
		stamps
	};
}

const CACHE = new Map<string, TownLayout>();

/** Cached town layout for a usable stage aspect ratio (quantized to 1/16 steps). */
export function getTownLayoutForAspect(usableAspect: number): TownLayout {
	const mode = pickTownMode(usableAspect);
	const aspect = Math.round(clamp(usableAspect, 0.42, 2.2) * 16) / 16;
	const key = `${mode}:${aspect}`;
	let layout = CACHE.get(key);
	if (!layout) {
		layout = buildTownLayout(mode, aspect);
		CACHE.set(key, layout);
	}
	return layout;
}
