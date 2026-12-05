/**
 * Random boards in which every edge matches (R4.1), for looking at how the tiles join. Seeded, so
 * a board can be looked at again. Pure.
 */
import { LAYOUTS, type Kind, type Placed } from '#lib/engine/marchwall.js';

/** What the tile shows on board side `side` after `rot` clockwise quarter-turns. */
export const kindAt = (layout: number, rot: number, side: number): Kind =>
	LAYOUTS[layout].sides[(side - rot + 4) % 4];

export function randomBoard(seed: number, width: number, height: number): Placed[] {
	let state = seed * 2654435761 + 1;
	const random = (n: number) => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return (state >>> 8) % n;
	};
	const out: Placed[] = [];
	const at = new Map<string, Placed>();
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const west = at.get(`${x - 1},${y}`);
			const north = at.get(`${x},${y - 1}`);
			const fitting = LAYOUTS.flatMap((_, tile) =>
				[0, 1, 2, 3].map((rot) => ({ x, y, tile, rot }))
			).filter(
				(p) =>
					(!west || kindAt(p.tile, p.rot, 3) === kindAt(west.tile, west.rot, 1)) &&
					(!north || kindAt(p.tile, p.rot, 0) === kindAt(north.tile, north.rot, 2))
			);
			if (!fitting.length) continue;
			const p = fitting[random(fitting.length)];
			out.push(p);
			at.set(`${x},${y}`, p);
		}
	}
	return out;
}
