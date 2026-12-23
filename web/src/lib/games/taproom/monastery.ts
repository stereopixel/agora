/**
 * The Monastery as a path (`tavern/TrackStrip.svelte`): a space that gives something is a large
 * stop, a plain one a small step between them. Where each space sits, where the monks stand so
 * none covers another, and what a player reaches next. Pure; lengths are in steps (a plain space
 * is 1 long).
 */
import { RULES, monasteryBonus } from './data.js';

export const SPACES = RULES.monastery.length;
export const gives = (x: number) => monasteryBonus(x).type !== 'none';
/** How long a stop with a gift is. */
export const STOP = 2.1;
const lengthOf = (x: number) => (gives(x) ? STOP : 1);

const ends = Array.from({ length: SPACES }, (_, x) => x).reduce<number[]>(
	(out, x) => [...out, (out.at(-1) ?? 0) + lengthOf(x)],
	[]
);
export const PATH_LENGTH = ends.at(-1)!;
export const centreOf = (x: number) => ends[x] - lengthOf(x) / 2;

/**
 * Where the monks at `spaces` stand: over their own space, moved apart just enough to be `gap`
 * from each other and inside the path. Same order as `spaces`; ties keep it.
 */
export function standing(spaces: readonly number[], gap: number): number[] {
	const order = spaces.map((_, i) => i).sort((a, b) => spaces[a] - spaces[b] || a - b);
	// groups of touching monks, each centred on what its members want
	const groups: { of: number[]; at: number }[] = [];
	const middle = (of: number[]) => {
		const want = of.reduce((n, i) => n + centreOf(spaces[i]), 0) / of.length;
		const half = (of.length * gap) / 2;
		return Math.min(PATH_LENGTH - half, Math.max(half, want));
	};
	for (const i of order) {
		let g = { of: [i], at: middle([i]) };
		for (let p = groups.at(-1); p; p = groups.at(-1)) {
			if (g.at - p.at >= ((g.of.length + p.of.length) * gap) / 2 - 1e-9) break;
			groups.pop();
			const of = [...p.of, ...g.of];
			g = { of, at: middle(of) };
		}
		groups.push(g);
	}
	const out: number[] = [];
	for (const g of groups)
		g.of.forEach((i, k) => (out[i] = g.at + (k - (g.of.length - 1) / 2) * gap));
	return out;
}

/** The next gift on the way from `x` (the path is a ring), and how many spaces off it is. */
export function nextGift(x: number): { space: number; steps: number } {
	let steps = 1;
	while (!gives((x + steps) % SPACES)) steps++;
	return { space: (x + steps) % SPACES, steps };
}
