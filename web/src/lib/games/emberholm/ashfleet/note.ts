import { RANK_NAMES, TRACKS, TRACK_NAMES, type AshView } from '#lib/engine/ashfleet.js';
import type { Building } from '#lib/engine/emberholm.js';

/** What Ashfleet has on a corner, for screen readers (Board's `cornerNote`). */
export function ashNote(
	ash: AshView,
	buildings: (Building | null)[],
	name: (s: number) => string,
	c: number
): string {
	const t = ash.metropolises.findIndex((x) => x === c);
	if (buildings[c]) {
		const parts = [
			t >= 0 ? `with the ${TRACK_NAMES[TRACKS[t]]} metropolis` : '',
			ash.palisades[c] ? 'and a palisade' : ''
		];
		return parts.filter(Boolean).join(' ');
	}
	const g = ash.guards[c];
	return g
		? `${name(g.owner)}'s ${g.active ? 'active' : 'idle'} ${RANK_NAMES[g.rank].toLowerCase()}`
		: '';
}
