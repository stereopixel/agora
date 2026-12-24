/**
 * Where the final count's numbers stand on the map: each on its own feature, near its middle, never
 * over another, and beside the follower that earned it where there is room. Pure.
 */
import type { Member, Placed } from '#lib/engine/marchwall.js';
import { middleOf } from './features.js';
import { boardSpot, type Pt } from './geometry.js';

/** A number to place, `w` wide (board units). */
export interface Tagged {
	members: readonly Member[];
	w: number;
}

interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}
const over = (a: Box, b: Box) =>
	Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

/** Reaches this many rings out from a feature when everything nearer is taken. */
const RINGS = 24;

/**
 * The middle of each number, in order. `h` is how tall they are, `figures` the feet of the
 * followers to keep in sight and `tall` how tall those stand.
 */
export function placeTags(
	board: readonly Placed[],
	tags: readonly Tagged[],
	h: number,
	figures: readonly Pt[] = [],
	tall = 0
): Pt[] {
	const gap = h * 0.12;
	const people = figures.map(([x, y]): Box => ({ x, y: y - tall / 2, w: tall * 0.6, h: tall }));
	const taken: Box[] = [];
	return tags.map(({ members, w }) => {
		const [mx, my] = middleOf(board, members);
		const own = members.flatMap(({ tile, piece }): Pt[] => {
			const p = board[tile];
			return [boardSpot(p, piece)];
		});
		const round = Array.from({ length: RINGS }, (_, r) =>
			Array.from({ length: 12 }, (_, i): Pt => {
				const turn = (i / 12) * Math.PI * 2;
				const far = (r + 1) * h * 0.5;
				return [mx + Math.cos(turn) * far, my + Math.sin(turn) * far];
			})
		).flat();
		const cost = (at: Pt, off: boolean) =>
			Math.hypot(at[0] - mx, at[1] - my) +
			(off ? h * 0.5 : 0) +
			(people.some((p) => over(p, { x: at[0], y: at[1], w, h })) ? h * 3 : 0);
		const best = [
			...own.map((at) => ({ at, cost: cost(at, false) })),
			...round.map((at) => ({ at, cost: cost(at, true) }))
		]
			.sort((a, b) => a.cost - b.cost)
			.find(({ at }) => {
				const box = { x: at[0], y: at[1], w: w + gap, h: h + gap };
				return !taken.some((t) => over(t, box));
			});
		const at = best?.at ?? [mx, my];
		taken.push({ x: at[0], y: at[1], w: w + gap, h: h + gap });
		return at;
	});
}
