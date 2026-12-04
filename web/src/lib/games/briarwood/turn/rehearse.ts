/**
 * Moves planned as a table opens, for the design pages: each is made by the same picks and taps a
 * player makes, so what they show is what a player would see.
 */
import type { Planner } from './planner.svelte.js';

export type Rehearsal = 'build' | 'battle' | 'march' | 'pile';

const first = (p: Planner) => {
	const g = [...p.targets][0];
	if (g !== undefined) p.tap(g);
};

export function rehearsal(r: Rehearsal): (p: Planner) => void {
	return (p) => {
		switch (r) {
			case 'build':
				p.pick('build-mill');
				return first(p);
			case 'battle':
				p.pick('battle');
				return first(p);
			case 'march':
				p.pick('march');
				// where from, then where to
				first(p);
				return first(p);
			case 'pile':
				p.pileTab = 'discard';
		}
	};
}
