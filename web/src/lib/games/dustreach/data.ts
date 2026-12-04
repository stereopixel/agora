/** Dustreach's tables, from the engine (`rules.json`, `map.json`: never retyped here). */
import rulesJson from './rules.json';
import mapJson from './map.json';
import type { Terrain } from '#lib/engine/dustreach.js';

export interface UnitInfo {
	name: string;
	gold: number;
	capacity: number;
	supply: number;
	range: number;
}
export interface Personality {
	name: string;
	kind: 'persistent' | 'combat' | 'oneUse' | 'score';
	text: string;
}
export interface Cell {
	index: number;
	/** Row from the top, 0-based. */
	row: number;
	/** First of the two half-hex columns the hex covers, 1-based (`RULES.md` R1.2a). */
	col: number;
	q: number;
	r: number;
	x: number;
	y: number;
	terrain: Terrain;
	neighbours: number[];
	portSite: boolean;
	level: number;
	resources: number[];
}

export const RULES = rulesJson as unknown as {
	units: UnitInfo[];
	goods: string[];
	farms: string[];
	kinds: string[];
	tiles: [number, number, number, number][];
	personalities: Personality[];
	revelations: [string, string][];
	revelationCards: number[];
	boxes: string[];
	trackEnd: number;
	sleeperStart: number;
	cubes: number;
	sanity: number;
	portGap: number;
};
export const CELLS = (mapJson as unknown as { cells: Cell[] }).cells;

export const UNIT = { infantry: 0, car: 1, artillery: 2, train: 3, airship: 4 } as const;
export const GOOD = { coal: 0, iron: 1, gold: 2, phosphate: 3 } as const;
export const GOOD_LETTER = ['K', 'I', 'G', 'P'];
export const GOOD_VAR = ['--dr-coal', '--dr-iron', '--dr-gold', '--dr-phosphate'];
export const FARM_LETTER = ['C', 'H', 'S'];
/** The glyph of each good, farm kind and Sleeper kind (`Glyph.svelte`), in the engine's order. */
export const GOOD_GLYPH = ['coal', 'iron', 'gold', 'phosphate'] as const;
export const FARM_GLYPH = ['corn', 'cattle', 'sheep'] as const;
export const KIND_GLYPH = [
	'cthulhu',
	'gloomtide',
	'wingborn',
	'risen',
	'wardens',
	'temple',
	'empty'
] as const;
export const KIND_LETTER = ['C', 'G', 'W', 'R', 'D', 'T', '·'];

/** A tile type's name, points and shield. */
export function tileInfo(face: number) {
	const [kind, level, vp, shield] = RULES.tiles[face];
	return { kind, name: RULES.kinds[kind], level, vp, shield, letter: KIND_LETTER[kind] };
}
