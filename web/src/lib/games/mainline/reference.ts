/** Pure data for Mainline's Play page (`Reference.svelte`); every number comes from `rules.json`. */
import type { Points } from '#lib/design/rulebook/PointCards.svelte';
import { RULES } from './data.js';

/** What you may do on a turn: one of these. */
export const TURN: readonly (readonly [string, string])[] = [
	['Take cards', 'Two, face up or from the deck. A face-up locomotive is your whole turn.'],
	['Build a route', 'As many cards of one colour as it has spaces. It scores at once.'],
	['Draw tickets', 'Draw 3, keep at least 1.'],
	['Build a station', 'Your first costs 1 card, the second 2 of a colour, the third 3.']
];

/** Lengths that exist, with their points. */
export const LENGTHS = RULES.points.flatMap((points, len) =>
	len && points ? [{ len, points }] : []
);

export const SCORING: Points[] = [
	{ name: 'Ticket done', value: '+', per: 'its number, if your line joins its cities' },
	{ name: 'Ticket missed', value: '−', per: 'its number' },
	{ name: 'Station left', value: String(RULES.stationPoints), per: 'each one not built' },
	{
		name: 'Longest line',
		value: String(RULES.expressPoints),
		per: 'to whoever has it, ties included'
	}
];
