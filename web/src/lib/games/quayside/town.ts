/**
 * Quayside's canonical Dutch canal & harbour city geometry, matching the guide-painted map
 * (`art/kit/guides/quayside-town-guide.png` → `town.webp` / `town@2x.webp`).
 *
 * One memorable city at every screen size:
 * - North bank (Old Town): Chapel Hill (Q0), Old Market (Q1), Lantern Row (Q2);
 * - East–West City Canal separating the north bank from the harbourfront;
 * - Grand North–South Canal between Col 1 and Col 2, flowing into the harbour basin;
 * - South bank (Harbourfront): Net Lofts (Q3), Customs Yard (Q4), Boatyard End (Q5);
 * - Working port along the bottom (brick quay, crane, 3 wooden piers, moored ships, lighthouse);
 * - West Market Square & East Canal Park/Windmill flanks revealed naturally on wide screens.
 *
 * All coordinates are in board units (one buildable lot = 1.0, `100 px` in the 2720×1530 guide).
 */
import { MAP } from '#lib/engine/quayside.js';

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface QuarterBox extends Rect {
	index: number;
	name: string;
}

export interface TownLayout {
	/** Asset basename in `web/static/art/quayside/<skin>/` (`town` or `town-portrait`). */
	asset: 'town' | 'town-portrait';
	/** Full painted canvas dimensions in board units (16:9 wide or 9:16 portrait). */
	width: number;
	height: number;
	/** Playable core bounds (the 6 quarters + inner canals + quay & piers) for `fitView`. */
	core: { x0: number; y0: number; x1: number; y1: number };
	/** Harbour geometry in board units. */
	quayY: number;
	wallY: number;
	waterY: number;
	/** The 6 quarters in this town layout. */
	quarters: QuarterBox[];
	/** Each lot's exact top-left in board units, indexed by `MAP.lots`. */
	lotAt: { x: number; y: number }[];
}

function buildLayout(
	asset: 'town' | 'town-portrait',
	width: number,
	height: number,
	colX: readonly number[],
	rowY: readonly number[],
	quarterPos: readonly (readonly [number, number])[],
	core: TownLayout['core'],
	harbour: { quayY: number; wallY: number; waterY: number }
): TownLayout {
	const quarters: QuarterBox[] = MAP.quarters.map((q, index) => {
		const [col, row] = quarterPos[index];
		return {
			index,
			name: q.name,
			x: colX[col],
			y: rowY[row],
			w: q.w,
			h: q.h
		};
	});
	const lotAt = MAP.lots.map((l) => {
		const raw = MAP.quarters[l.quarter];
		const q = quarters[l.quarter];
		return {
			x: q.x + (l.x - raw.x),
			y: q.y + (l.y - raw.y)
		};
	});
	return { asset, width, height, core, ...harbour, quarters, lotAt };
}

/** Canonical 3×2 widescreen painted town (16:9, `town@2x.webp`). */
export const TOWN_WIDE: TownLayout = buildLayout(
	'town',
	27.2,
	15.3,
	[6.85, 11.95, 16.35],
	[0.95, 7.35],
	[
		[0, 0],
		[1, 0],
		[2, 0],
		[0, 1],
		[1, 1],
		[2, 1]
	],
	{ x0: 6.65, y0: 0.83, x1: 20.55, y1: 14.35 },
	{ quayY: 12.35, wallY: 13.05, waterY: 13.3 }
);

/** Dedicated 2×3 vertical portrait painted town (9:16, `town-portrait@2x.webp`) for phones. */
export const TOWN_PORTRAIT: TownLayout = buildLayout(
	'town-portrait',
	11.7,
	20.8,
	[1.15, 6.55],
	[1.3, 7.3, 13.6],
	[
		[0, 0],
		[1, 0],
		[0, 1],
		[0, 2],
		[1, 1],
		[1, 2]
	],
	{ x0: 0.97, y0: 1.15, x1: 10.73, y1: 20.55 },
	{ quayY: 18.6, wallY: 19.25, waterY: 19.5 }
);

/**
 * Where a phone's camera frames some lots: their box in board units, `pad` units round it, and
 * how much of the screen's foot is covered (a dock's height) so they sit above it. Null with none.
 */
export function framing(town: TownLayout, lots: readonly number[], pad: number, bottom: number) {
	const at = lots.map((l) => town.lotAt[l]).filter(Boolean);
	if (!at.length) return null;
	return {
		box: {
			x0: Math.min(...at.map((o) => o.x)) - pad,
			y0: Math.min(...at.map((o) => o.y)) - pad,
			x1: Math.max(...at.map((o) => o.x)) + 1 + pad,
			y1: Math.max(...at.map((o) => o.y)) + 1 + pad
		},
		bottom
	};
}
