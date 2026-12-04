/**
 * The bays: every port site is drawn with water on each side that has no land neighbour. Pure (axial
 * coordinates from `map.json`), so a test can check it against the real map.
 */
import type { Cell } from './data.js';

export interface Water {
	/** Centre, in hex units (pointy-top, circumradius 1). */
	x: number;
	y: number;
	/** Axial position. */
	q: number;
	r: number;
	/** The port-site hexes it lies beside (indices). */
	of: number[];
}

const SQ3 = Math.sqrt(3);
const DIRS: [number, number][] = [
	[1, 0],
	[1, -1],
	[0, -1],
	[-1, 0],
	[-1, 1],
	[0, 1]
];

/** Water hexes beside the port sites, one entry per position (shared bays list both sites). */
export function waterAround(cells: readonly Cell[]): Water[] {
	const land = new Set(cells.map((c) => `${c.q},${c.r}`));
	const out = new Map<string, Water>();
	for (const c of cells) {
		if (!c.portSite) continue;
		for (const [dq, dr] of DIRS) {
			const q = c.q + dq;
			const r = c.r + dr;
			const key = `${q},${r}`;
			if (land.has(key)) continue;
			const w = out.get(key);
			if (w) w.of.push(c.index);
			else {
				// the island is centred on the origin, as the cells' own x and y are
				const x = c.x + SQ3 * (dq + dr / 2);
				const y = c.y + 1.5 * dr;
				out.set(key, { x, y, q, r, of: [c.index] });
			}
		}
	}
	return [...out.values()];
}
