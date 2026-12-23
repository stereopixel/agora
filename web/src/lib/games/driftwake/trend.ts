/** How the game went, for the results, from the engine's tally (D14.12). Pure. */
import type { PublicView } from '#lib/engine/driftwake.js';
import type { BreakdownRow, Trend } from '#lib/screens/Results.svelte';

/** A line per seat, a value as each turn ended. */
export function trendOf(pub: PublicView): Trend | null {
	const turns = pub.tally?.turns ?? [];
	if (turns.length < 2) return null;
	return {
		title: 'Prestige as each turn ended',
		short: 'Prestige',
		labels: turns.map((_, i) => String(i + 1)),
		values: pub.players.map((_, s) => turns.map((t) => t[s]))
	};
}

export function breakdownOf(pub: PublicView): BreakdownRow[] {
	const from = pub.tally?.from ?? [];
	if (!from.length) return [];
	return [
		{ label: 'Contracts', points: from.map((f) => f.contracts) },
		{ label: 'Objectives', points: from.map((f) => f.objectives) },
		{ label: 'Lost to hazard', points: from.map((f) => -f.hazard) }
	];
}
