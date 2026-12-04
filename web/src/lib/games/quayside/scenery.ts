/**
 * What the town's open ground is dressed with: the two plazas beside the bottom row of blocks and
 * the garden cells inside the blocks. Pure data, so the board and the look board draw the same
 * town, and no browser ever picks anything at random. The pieces are drawn by `Piece.svelte`, at
 * their real size against a lot, so only where they stand is decided here.
 *
 * A plaza piece stands at a fraction (x, y) of its square.
 */
import type { KeepOut, View } from '../fit.js';
import type { Kind } from './Piece.svelte';

export interface Placed {
	kind: Kind;
	x: number;
	y: number;
	scale?: number;
	rotate?: number;
}

/** The left plaza: a market square, three stalls up top, a well in the middle, two more stalls. */
export const MARKET: Placed[] = [
	{ kind: 'tree', x: 0.09, y: 0.07, scale: 1.15 },
	{ kind: 'pine', x: 0.92, y: 0.07, scale: 1.15 },
	{ kind: 'stall', x: 0.24, y: 0.22, scale: 1.1 },
	{ kind: 'stall', x: 0.5, y: 0.22, scale: 1.1 },
	{ kind: 'stall', x: 0.76, y: 0.22, scale: 1.1 },
	{ kind: 'crates', x: 0.17, y: 0.44 },
	{ kind: 'well', x: 0.5, y: 0.49, scale: 1.2 },
	{ kind: 'barrels', x: 0.83, y: 0.44 },
	{ kind: 'stall', x: 0.27, y: 0.7, scale: 1.1 },
	{ kind: 'stall', x: 0.73, y: 0.7, scale: 1.1 },
	{ kind: 'cart', x: 0.5, y: 0.82 },
	{ kind: 'bush', x: 0.09, y: 0.92, scale: 1.1 },
	{ kind: 'bush', x: 0.91, y: 0.92, scale: 1.1 }
];

/** The right plaza: a fountain garden, benches and lamps around the fountain, beds at the corners. */
export const GARDEN: Placed[] = [
	{ kind: 'tree', x: 0.09, y: 0.07, scale: 1.15 },
	{ kind: 'tree', x: 0.91, y: 0.07, scale: 1.15 },
	{ kind: 'flowers', x: 0.26, y: 0.14, scale: 1.1 },
	{ kind: 'flowers', x: 0.74, y: 0.14, scale: 1.1 },
	{ kind: 'bench', x: 0.5, y: 0.29, scale: 1.1 },
	{ kind: 'lamp', x: 0.24, y: 0.36, scale: 1.2 },
	{ kind: 'lamp', x: 0.76, y: 0.36, scale: 1.2 },
	{ kind: 'bench', x: 0.22, y: 0.5, scale: 1.1, rotate: -90 },
	{ kind: 'fountain', x: 0.5, y: 0.5, scale: 1.1 },
	{ kind: 'bench', x: 0.78, y: 0.5, scale: 1.1, rotate: 90 },
	{ kind: 'lamp', x: 0.24, y: 0.64, scale: 1.2 },
	{ kind: 'lamp', x: 0.76, y: 0.64, scale: 1.2 },
	{ kind: 'bench', x: 0.5, y: 0.71, scale: 1.1, rotate: 180 },
	{ kind: 'flowers', x: 0.26, y: 0.87, scale: 1.1 },
	{ kind: 'flowers', x: 0.74, y: 0.87, scale: 1.1 },
	{ kind: 'bush', x: 0.09, y: 0.93, scale: 1.1 },
	{ kind: 'bush', x: 0.91, y: 0.93, scale: 1.1 }
];

/** Open squares beside a short row, left to right: the market, then the garden. */
export const plazaPieces = (i: number): Placed[] => (i % 2 === 0 ? MARKET : GARDEN);

/** What a garden cell inside a block holds. */
export const GARDEN_KINDS = ['tree', 'bush', 'pine', 'flowers'] as const;
export type GardenKind = (typeof GARDEN_KINDS)[number];

/** How big each is drawn so it sits inside one lot-sized cell (0.88 wide). */
export const GARDEN_SCALE: Record<GardenKind, number> = {
	tree: 1.0,
	bush: 1.35,
	pine: 1.1,
	flowers: 1.1
};

/**
 * One kind per garden cell of a block (`[x, y]`, in the block's own cells), never the same as a
 * neighbour's left, right, above or below, the same every time. Cells are taken in order; each
 * takes the next kind in turn that no already placed neighbour has.
 */
export function gardenKinds(cells: readonly (readonly [number, number])[], seed = 0): GardenKind[] {
	const at = new Map<string, GardenKind>();
	return cells.map(([x, y], n) => {
		const near = [`${x - 1},${y}`, `${x + 1},${y}`, `${x},${y - 1}`, `${x},${y + 1}`].map((k) =>
			at.get(k)
		);
		const start = (seed + n + 2 * x + y) % GARDEN_KINDS.length;
		const kind =
			GARDEN_KINDS.map((_, k) => GARDEN_KINDS[(start + k) % GARDEN_KINDS.length]).find(
				(g) => !near.includes(g)
			) ?? GARDEN_KINDS[start];
		at.set(`${x},${y}`, kind);
		return kind;
	});
}

/** The harbour's boats: where along the quay (a fraction of its width), how big, and facing left. */
export const BOATS = [
	{ f: 0.15, k: 1.0, flip: false },
	{ f: 0.55, k: 0.8, flip: true },
	{ f: 0.79, k: 0.95, flip: false }
];

/** What each garden cell (a feature with no kind) of each block holds, keyed `quarter,x,y`. */
export function gardenMap(
	quarters: readonly { features: readonly (readonly [number, number, string?])[] }[]
): Map<string, GardenKind> {
	const at = new Map<string, GardenKind>();
	quarters.forEach((q, qi) => {
		const cells = q.features.filter(([, , kind]) => !kind);
		gardenKinds(cells.map(([x, y]) => [x, y] as [number, number])).forEach((kind, k) =>
			at.set(`${qi},${cells[k][0]},${cells[k][1]}`, kind)
		);
	});
	return at;
}

/**
 * For each lot, whether no lot of its block lies beyond it on screen (below it on the landscape
 * board, to its right on the upright one): those are the lots whose raised side shows.
 */
export function openBelow(
	lots: readonly { quarter: number; x: number; y: number }[],
	portrait: boolean
): boolean[] {
	const has = new Set(lots.map((l) => `${l.quarter},${l.x},${l.y}`));
	return lots.map(
		(l) => !has.has(portrait ? `${l.quarter},${l.x + 1},${l.y}` : `${l.quarter},${l.x},${l.y + 1}`)
	);
}

/** Points round the town's edge (it fills a `w` by `h` frame): what a fit must keep in sight. */
export function rimOf(w: number, h: number) {
	const r = 0.2;
	const along = (from: number, to: number) => {
		const n = Math.ceil((to - from) / (2 * r));
		return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
	};
	const out = r - 0.15;
	const xs = along(out, w - out);
	const ys = along(out, h - out);
	return [
		...xs.flatMap((x) => [
			{ x, y: out, r },
			{ x, y: h - out, r }
		]),
		...ys.flatMap((y) => [
			{ x: out, y, r },
			{ x: w - out, y, r }
		])
	];
}

// ---- the town around the town: what fills the rest of the stage --------------------------------

/** From, to: along one axis, in board units. */
export type Interval = [number, number];

export interface Cell {
	/** Its place in the street grid, counted from the town: stable as the view changes. */
	key: string;
	x: number;
	y: number;
	w: number;
	h: number;
	kind: 'roofs' | 'garden' | 'square';
	seed: number;
}

/**
 * A street grid's blocks along one axis: the town's own, then more of the outermost one's size
 * until `from`..`to` is covered. Each with its index (the town's first block is 0).
 */
export function lane(town: readonly Interval[], from: number, to: number, gap: number) {
	const out = town.map(([a, b], i) => ({ a, b, i, town: true }));
	const first = town[0];
	const last = town[town.length - 1];
	const before = first[1] - first[0];
	const after = last[1] - last[0];
	for (let b = first[0] - gap, i = -1; b > from; b -= before + gap, i--)
		out.unshift({ a: b - before, b, i, town: false });
	for (let a = last[1] + gap, i = town.length; a < to; a += after + gap, i++)
		out.push({ a, b: a + after, i, town: false });
	return out;
}

const KINDS: Cell['kind'][] = ['roofs', 'roofs', 'garden', 'roofs', 'square'];

/**
 * The blocks of quiet town drawn round the playable one, on the same street grid, over all of
 * `view`; none past the `quay` (the harbour) when there is one.
 */
export function surroundings(
	town: { cols: readonly Interval[]; rows: readonly Interval[] },
	view: { x: number; y: number; w: number; h: number },
	quay: number | null,
	gap: number
): Cell[] {
	const xs = lane(town.cols, view.x, view.x + view.w, gap);
	const ys = lane(town.rows, view.y, view.y + view.h, gap);
	return ys.flatMap((row) => {
		const bottom = quay === null ? row.b : Math.min(row.b, quay - 0.2);
		if (bottom - row.a < 0.8) return [];
		return xs
			.filter((col) => !(col.town && row.town))
			.map((col) => {
				const seed = Math.abs(col.i * 7 + row.i * 3);
				return {
					key: `${col.i},${row.i}`,
					x: col.a,
					y: row.a,
					w: col.b - col.a,
					h: bottom - row.a,
					kind: KINDS[seed % KINDS.length],
					seed
				};
			});
	});
}

/** The rooftops that fill a block: two terraces back to back, in a few lengths. */
export function roofsOf(c: Pick<Cell, 'x' | 'y' | 'w' | 'h' | 'seed'>) {
	const inset = 0.18;
	const w = c.w - 2 * inset;
	const h = c.h - 2 * inset;
	const down = h >= w;
	const long = down ? h : w;
	const deep = ((down ? w : h) - 0.14) / 2;
	const out: { x: number; y: number; w: number; h: number; tone: number; down: boolean }[] = [];
	for (let side = 0; side < 2; side++) {
		let at = 0;
		for (let n = 0; long - at > 0.35; n++) {
			const want = 0.75 + ((c.seed + n * 2 + side) % 3) * 0.3;
			const len = long - at - want < 0.5 ? long - at : want;
			const across = side * (deep + 0.14);
			out.push({
				x: c.x + inset + (down ? across : at),
				y: c.y + inset + (down ? at : across),
				w: down ? deep : len - 0.08,
				h: down ? len - 0.08 : deep,
				tone: (c.seed + n + side * 2) % 3,
				down
			});
			at += len;
		}
	}
	return out;
}

/** How much harbour shows below the town when there is room to choose, in board units. */
const WATER = 0.6;

/**
 * A fitted view moved so spare height goes to the streets above rather than to open water below
 * the town (`bottom`, its frame's), unless something sits along the foot of the `height` px box.
 */
export function towardQuay(view: View, bottom: number, height: number, keep: KeepOut[]): View {
	const spare = view.y + view.h - bottom - WATER;
	if (spare <= 0 || keep.some((k) => k.y + k.h > height * 0.6)) return view;
	return { ...view, y: view.y - spare };
}
