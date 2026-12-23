/** How the game went, for the results. Pure. */
import type { Column, PublicView } from '#lib/engine/colossi.js';
import type { BreakdownRow, Trend } from '#lib/screens/Results.svelte';

export const COLUMNS: readonly (readonly [Column, string])[] = [
	['conflicts', 'Conflicts'],
	['treasury', 'Treasury'],
	['monument', 'Monument'],
	['civic', 'Civic'],
	['learning', 'Learning'],
	['trade', 'Trade'],
	['guilds', 'Guilds']
];

/** Every seat's points as they stood after each pick; the last one is the final count. */
export function trendOf(pub: PublicView): Trend | null {
	if (pub.history.length < 2) return null;
	return {
		title: 'Points as they stood, pick by pick',
		short: 'Points',
		labels: ['Start', ...pub.history.map((_, i) => `${Math.floor(i / 6) + 1}.${(i % 6) + 1}`)],
		values: pub.cities.map((_, s) => [0, ...pub.history.map((r) => r[s])])
	};
}

export function breakdownOf(pub: PublicView): BreakdownRow[] {
	if (!pub.finals.length) return [];
	return COLUMNS.map(([column, label]) => ({
		label,
		points: pub.finals.map((f) =>
			f.lines.reduce((n, l) => n + (l.column === column ? l.points : 0), 0)
		)
	}));
}
