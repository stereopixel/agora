/**
 * Quayside's sprites, read through the shared `PxArt` (`games/pixel.ts`): the 12 shop tiles (their
 * grey frame tinted to each seat), the claim post, the number plate and the town's props. Every
 * sprite is painted (the `storybook` art set, `art/kit/compose_quayside.py`) and sized in art
 * pixels from its `kit.json` entry. Also the lot geometry helpers the board and effects share.
 */
import { MAP } from '#lib/engine/quayside.js';
import { artRoot, artVersion } from '#lib/skins/art.js';
import type { KeepOut, View } from '../fit.js';
import { PxArt, type PxSprite } from '../pixel.js';
import type { Pt } from '../svg.js';
import kit from '../../../../static/art/quayside/storybook/kit.json';

const { art_px: ART_PX, ...pieces } = kit as unknown as { art_px: number } & Record<
	string,
	{ w: number; h: number; fx: number; fy: number; seats?: boolean }
>;

/** Each sprite: size in art pixels, and whether each seat has its own. */
export const PAINTED: Record<string, PxSprite> = {};
/** Where each sprite stands on the ground, as a share of its width and height. */
export const FOOT: Record<string, { x: number; y: number }> = {};
for (const [id, p] of Object.entries(pieces)) {
	PAINTED[id] = { w: p.w / ART_PX, h: p.h / ART_PX, seats: !!p.seats };
	FOOT[id] = { x: p.fx / p.w, y: p.fy / p.h };
}

/** The painted set, in the art root the table was given. */
class QuaysideArt extends PxArt {
	override href(id: string, seat: number | null = null) {
		const root = artRoot('quayside');
		const suffix = PAINTED[id]?.seats && seat !== null ? `.seat-${((seat % 8) + 8) % 8}` : '';
		return `${root}/${id}${suffix}@2x.webp${artVersion(root)}`;
	}
}

export const ART = new QuaysideArt('', PAINTED);

/** Logical art units across one buildable lot (`96`). */
export const LOT_PX = 96;
/** Board units per logical art unit (one lot is 1 board unit). */
export const UNIT = 1 / LOT_PX;

/** Sprite id in `ART` by trade index (matches `TRADES` order in `#lib/engine/quayside.js`). */
export const TRADE_SPRITES = [
	'tile-chandler',
	'tile-sailmaker',
	'tile-lanterns',
	'tile-fishmonger',
	'tile-bakery',
	'tile-cooper',
	'tile-ropewalk',
	'tile-smokehouse',
	'tile-tavern',
	'tile-shipyard',
	'tile-warehouse',
	'tile-brewery'
] as const;

export function tradeSprite(trade: number): string {
	return TRADE_SPRITES[trade] ?? TRADE_SPRITES[0];
}

const SIDES: readonly [number, number, number, number, number, number][] = [
	[0, -1, 0, 0, 1, 0],
	[1, 0, 1, 0, 1, 1],
	[0, 1, 0, 1, 1, 1],
	[-1, 0, 0, 0, 0, 1]
];

/** SVG perimeter path around a contiguous set of lots in board units. */
export function lotPerimeter(
	lots: readonly number[],
	lotAt: readonly Pt[],
	cellIndex: ReadonlyMap<string, number>
): string {
	const inside = new Set(lots);
	const segs: string[] = [];
	for (const i of lots) {
		const l = MAP.lots[i];
		const o = lotAt[i];
		if (!l || !o) continue;
		for (const [dx, dy, x1, y1, x2, y2] of SIDES) {
			const n = cellIndex.get(`${l.quarter}:${l.x + dx}:${l.y + dy}`);
			if (n !== undefined && inside.has(n)) continue;
			segs.push(`M${o.x + x1} ${o.y + y1}L${o.x + x2} ${o.y + y2}`);
		}
	}
	return segs.join('');
}

/** Visual centre of a business: the lot closest to its centroid, so L/U shapes stay anchored. */
export function lotAnchor(lots: readonly number[], lotAt: readonly Pt[]): Pt {
	const pts = lots.map((i) => ({ x: lotAt[i].x + 0.5, y: lotAt[i].y + 0.5 }));
	const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
	const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
	return pts.reduce((a, b) =>
		Math.hypot(b.x - cx, b.y - cy) < Math.hypot(a.x - cx, a.y - cy) ? b : a
	);
}

/** Points along the playable town's edge (blocks + promenade) for `fitView` to keep clear of
 * floating overlays, pushing the town tightly to the stage edges with zero wasted side margin. */
export function rimOf(w: number, h: number, seaY: number) {
	const r = 0.08;
	const along = (from: number, to: number) => {
		const n = Math.max(2, Math.ceil((to - from) / 0.5));
		return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
	};
	const x0 = 0.08;
	const x1 = Math.max(x0 + 1, w - 0.08);
	const y0 = 0.06;
	const y1 = Math.min(h - 0.06, seaY + 0.14);
	const xs = along(x0, x1);
	const ys = along(y0, y1);
	return [
		...xs.flatMap((x) => [
			{ x, y: y0, r },
			{ x, y: y1, r }
		]),
		...ys.flatMap((y) => [
			{ x: x0, y, r },
			{ x: x1, y, r }
		])
	];
}

/** Cap spare sea below the harbour so the quay stays close to the bottom bar. */
const WATER = 0.3;
export function towardQuay(view: View, bottom: number, height: number, keep: KeepOut[]): View {
	const spare = view.y + view.h - bottom - WATER;
	if (spare <= 0 || keep.some((k) => k.y + k.h > height * 0.6)) return view;
	return { ...view, y: view.y - spare };
}
