/**
 * What the table marks (docs/ui-standard.md, tenet 13): the cards you can take while you may
 * (also with a route or a city half picked: taking one is changing your mind), and routes or cities only once you have said you want to build. Pure.
 */
import type { Action } from '#lib/engine/mainline.js';

export type Mode = 'look' | 'tickets' | 'route' | 'station';

export interface Marks {
	/** Places in the row. */
	row: ReadonlySet<number>;
	deck: boolean;
	routes: ReadonlySet<number>;
	cities: ReadonlySet<number>;
}

const NONE: ReadonlySet<number> = new Set();

export const claimable = (legal: readonly Action[]): Set<number> =>
	new Set(legal.flatMap((a) => (a.type === 'claim' ? [a.route] : [])));
export const buildable = (legal: readonly Action[]): Set<number> =>
	new Set(legal.flatMap((a) => (a.type === 'build' ? [a.city] : [])));

export function marksFor(legal: readonly Action[], mode: Mode): Marks {
	return {
		row: new Set(legal.flatMap((a) => (a.type === 'takeRow' ? [a.slot] : []))),
		deck: legal.some((a) => a.type === 'takeDeck'),
		routes: mode === 'route' ? claimable(legal) : NONE,
		cities: mode === 'station' ? buildable(legal) : NONE
	};
}
