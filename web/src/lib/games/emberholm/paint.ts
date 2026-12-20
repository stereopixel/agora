/**
 * Emberholm's painted parts (`/art/emberholm/<art>/`, built by `art/kit/compose_emberholm.py`):
 * where each picture is, and how big the board draws it in map units (a hex's corner is 1 unit from
 * its centre). The island is shuffled every game, so the board places these parts itself.
 *
 * Sizes follow the art direction for this game (docs/art-direction.md): a road covers about 60% of
 * its side so every corner keeps a gap for its building, and pieces are tinted whole to their seat.
 */
import { artVersion } from '#lib/skins/art.js';
import type { Terrain } from '#lib/engine/emberholm.js';

/** The maps whose sea and shoreline are painted as one picture (`ground/<map>.webp`). */
export const GROUNDS: Record<string, { pad: number }> = {
	standard: { pad: 2.6 },
	large: { pad: 2.6 }
};

/** Each piece's picture: its size in pixels and where it stands (its foot), from `kit.json`. */
const PIECES = {
	settlement: { w: 116, h: 126, fx: 55.6, fy: 121.8 },
	city: { w: 118, h: 156, fx: 64.3, fy: 152 },
	road: { w: 293, h: 70, fx: 146.5, fy: 35 },
	robber: { w: 114, h: 166, fx: 65.6, fy: 161.8 },
	token: { w: 166, h: 166, fx: 83, fy: 83 },
	badge: { w: 166, h: 166, fx: 83, fy: 83 },
	pier: { w: 355, h: 166, fx: 177.5, fy: 83 },
	// Ashfleet
	militia: { w: 64, h: 126, fx: 31.6, fy: 121.9 },
	veteran: { w: 61, h: 126, fx: 28.6, fy: 122 },
	champion: { w: 66, h: 126, fx: 29, fy: 122 },
	'militia-idle': { w: 62, h: 102, fx: 30.8, fy: 97.9 },
	'veteran-idle': { w: 56, h: 102, fx: 28.2, fy: 98 },
	'champion-idle': { w: 56, h: 102, fx: 28, fy: 98 },
	palisade: { w: 121, h: 106, fx: 60.2, fy: 101.7 },
	'metro-trade': { w: 143, h: 186, fx: 62.3, fy: 181.4 },
	'metro-politics': { w: 137, h: 186, fx: 68.6, fy: 181.4 },
	'metro-science': { w: 118, h: 186, fx: 59.2, fy: 181.4 },
	factor: { w: 101, h: 126, fx: 56, fy: 122 },
	// Tidewild
	ship: { w: 109, h: 116, fx: 48, fy: 112 },
	corsair: { w: 161, h: 156, fx: 75.7, fy: 151.8 },
	kin: { w: 105, h: 102, fx: 41.5, fy: 98.1 },
	loom: { w: 137, h: 126, fx: 69, fy: 121.9 },
	keep: { w: 131, h: 156, fx: 65, fy: 151.9 },
	'keep-taken': { w: 130, h: 137, fx: 64.8, fy: 132.9 },
	'works-1': { w: 101, h: 82, fx: 46.8, fy: 77.8 },
	'works-2': { w: 101, h: 102, fx: 45.3, fy: 97.8 },
	'works-3': { w: 101, h: 134, fx: 44.8, fy: 129.8 },
	'works-4': { w: 100, h: 175, fx: 44.9, fy: 170.8 },
	'works-5': { w: 101, h: 205, fx: 45.3, fy: 200.8 }
} as const;
/** Where the palisade's open middle is (px from its top): its back is drawn behind the city. */
export const PALISADE_SPLIT = 54;
export type PieceId = keyof typeof PIECES;

/** How wide each piece is drawn, in map units. */
export const WIDTH: Record<PieceId, number> = {
	settlement: 0.4,
	city: 0.5,
	road: 0.62,
	robber: 0.42,
	token: 0.6,
	badge: 0.62,
	pier: 1,
	// a guard is about a settlement's height; a metropolis a little grander than a city
	militia: 0.27,
	veteran: 0.26,
	champion: 0.28,
	'militia-idle': 0.32,
	'veteran-idle': 0.29,
	'champion-idle': 0.29,
	palisade: 0.7,
	'metro-trade': 0.62,
	'metro-politics': 0.6,
	'metro-science': 0.52,
	factor: 0.34,
	// a ship fits half its side; the corsair is plainly bigger than any ship
	ship: 0.46,
	corsair: 0.7,
	kin: 0.72,
	loom: 0.8,
	keep: 0.9,
	'keep-taken': 0.9,
	// the works' stages share one scale: same width, taller as they rise
	'works-1': 0.72,
	'works-2': 0.72,
	'works-3': 0.72,
	'works-4': 0.713,
	'works-5': 0.72
};

/** Ashfleet's pieces in seat colours, and the ones in their own colours. */
export type SeatPiece =
	| 'settlement'
	| 'city'
	| 'road'
	| `${'militia' | 'veteran' | 'champion'}${'' | '-idle'}`
	| `metro-${'trade' | 'politics' | 'science'}`
	| 'ship';
export type PlainPart =
	| 'robber'
	| 'token'
	| 'badge'
	| 'pier'
	| 'palisade'
	| 'fleet'
	| 'factor'
	| 'shield'
	| `event-${'ship' | 'trade' | 'politics' | 'science'}`
	| 'corsair'
	| 'kin'
	| 'loom'
	| 'keep'
	| 'keep-taken'
	| `works-${1 | 2 | 3 | 4 | 5}`;
/** A guard's picture: its rank, standing when active, seated when idle. */
export const guardPiece = (rank: number, active: boolean) =>
	`${(['militia', 'veteran', 'champion'] as const)[Math.min(Math.max(rank, 1), 3) - 1]}${active ? '' : '-idle'}` as SeatPiece &
		PieceId;
/** The goods' painted names, in the engine's order (`GOODS`). */
const GOOD_ART = ['lumber', 'brick', 'wool', 'grain', 'ore', 'paper', 'cloth', 'coin'];

/** A piece placed with its foot at (x, y): the image's box in map units. */
export function placed(id: PieceId, x: number, y: number, width = WIDTH[id]) {
	const p = PIECES[id];
	const k = width / p.w;
	return { x: x - p.fx * k, y: y - p.fy * k, width, height: p.h * k };
}

/** Half the shore halo's side, in units (`compose_emberholm.py`: 1 + SHORE_OUT x 1.2). */
export const HALO = 1 + 0.62 * 1.2;

/** Thickness of a road and a pier, in map units (they're stretched along their side or run). */
export const ROAD_THICK = 0.15;
export const PIER_THICK = 0.22;
/** A road covers this much of its side, centred. */
export const ROAD_SPAN = 0.62;

/** The terrains painted twice: which picture a hex shows is fixed by where it is, never random. */
const VARIANTS = new Set<string>([
	'desert',
	'fields',
	'forest',
	'hills',
	'mountain',
	'pasture',
	'vein'
]);
export const variantOf = (t: Terrain, hex: number) =>
	VARIANTS.has(t) && (hex * 7 + t.length) % 2 === 1 ? `${t}-2` : t;
export const PAINTED_LAND = new Set<string>([
	'forest',
	'hills',
	'pasture',
	'fields',
	'mountain',
	'desert',
	'vein',
	'mist'
]);

/** The picture URLs under an art root. */
export const paint = {
	land: (root: string, t: Terrain, hex: number) =>
		`${root}/land/${variantOf(t, hex)}.webp${artVersion(root)}`,
	ground: (root: string, map: string) => `${root}/ground/${map}.webp${artVersion(root)}`,
	sea: (root: string) => `${root}/sea.webp${artVersion(root)}`,
	/** The shoreline round one land hex (`HALO` units from its centre to the picture's edge). */
	halo: (root: string) => `${root}/halo.webp${artVersion(root)}`,
	piece: (root: string, id: SeatPiece, seat: number) =>
		`${root}/${id}.seat-${((seat % 8) + 8) % 8}.webp${artVersion(root)}`,
	part: (root: string, id: PlainPart) => `${root}/${id}.webp${artVersion(root)}`,
	/** A good's round picture: the five resources, and Ashfleet's paper, cloth and coin. */
	res: (root: string, r: number) => `${root}/res-${GOOD_ART[r]}.webp${artVersion(root)}`,
	fleetLane: (root: string) => `${root}/fleet-lane.webp${artVersion(root)}`,
	card: (root: string, name: string) => `${root}/cards/${name}.webp${artVersion(root)}`,
	card2x: (root: string, name: string) => `${root}/cards/${name}@2x.webp${artVersion(root)}`,
	rail: (root: string) => `${root}/rail.webp${artVersion(root)}`
};
