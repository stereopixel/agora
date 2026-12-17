/**
 * Briarwood's painted parts (`/art/briarwood/<art>/`, built by `art/kit/compose_briarwood.py`):
 * their sizes in pixels at 1x and where each stands (its foot), from `kit.json`. The board
 * re-lays itself to the screen, so it places these parts at runtime; one web pixel of a part is
 * `U` board units (a glade's ring is `rPx` art pixels, `ART` web pixels each).
 */
import { artVersion } from '#lib/skins/art.js';
import { R } from '../board.logic.js';
import LAYOUT from './px-layout.json';

/** Web pixels per art pixel at 1x (`kit.json` `art`). */
export const ART = 2;
/** Board units in one web pixel of a painted part. */
export const U = R / (LAYOUT.rPx * ART);

export type Tile = 'ground' | 'ground-winter' | 'ground-mountain' | 'path' | 'path-stone' | 'water';
/** A seamless tile's side in pixels. */
export const TILE_PX: Record<Tile, number> = {
	ground: 512,
	'ground-winter': 512,
	'ground-mountain': 512,
	path: 256,
	'path-stone': 256,
	water: 256
};

export type Scenery =
	'oak' | 'maple' | 'birch' | 'firs' | 'bush' | 'boulder' | 'willow' | 'pine' | 'crag';
export const SCENERY: Record<Scenery, { w: number; h: number; fx: number; fy: number }> = {
	oak: { w: 153, h: 192, fx: 76.3, fy: 189.6 },
	maple: { w: 137, h: 208, fx: 70.1, fy: 205.7 },
	birch: { w: 118, h: 200, fx: 58.8, fy: 197.7 },
	firs: { w: 147, h: 208, fx: 71.9, fy: 205.7 },
	bush: { w: 103, h: 88, fx: 52.5, fy: 86.2 },
	boulder: { w: 93, h: 72, fx: 49.7, fy: 70.4 },
	// the expansions' parts (sheet 24)
	willow: { w: 186, h: 208, fx: 87.5, fy: 206.4 },
	pine: { w: 102, h: 224, fx: 51.4, fy: 222.7 },
	crag: { w: 139, h: 168, fx: 70.6, fy: 166.7 }
};
/** A clearing is one square picture, its glade at the middle. */
export const CLEARING_PX = 300;

export const paint = {
	tile: (root: string, t: Tile) => `${root}/${t}.webp${artVersion(root)}`,
	clearing: (root: string, slots: number) =>
		`${root}/clearing-${Math.min(3, Math.max(1, slots))}.webp${artVersion(root)}`,
	scenery: (root: string, s: Scenery) => `${root}/${s}.webp${artVersion(root)}`
};
