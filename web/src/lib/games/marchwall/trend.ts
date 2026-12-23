/** How the game went, for the results, from the engine's tally (R10.4). Pure. */
import type { PublicView } from '#lib/engine/marchwall.js';
import type { BreakdownRow, Trend } from '#lib/screens/Results.svelte';

/** A line per seat: the points after each round of turns, then after the final count. */
export function trendOf(pub: PublicView): Trend | null {
	const turns = pub.tally?.turns ?? [];
	if (turns.length < 3) return null;
	const laid = turns.slice(0, -1);
	// each round's last tile, and always the last one laid
	const at = laid.flatMap((_, i) => ((i + 1) % pub.seats && i !== laid.length - 1 ? [] : [i]));
	const rows = [...at.map((i) => laid[i]), turns.at(-1)!];
	return {
		title: 'Points round by round',
		short: 'Points',
		labels: [...at.map((_, n) => String(n + 1)), 'End'],
		values: pub.scores.map((_, s) => rows.map((r) => r[s]))
	};
}

export function breakdownOf(pub: PublicView): BreakdownRow[] {
	const from = pub.tally?.from ?? [];
	if (!from.length) return [];
	return [
		{ label: 'Towns', points: from.map((f) => f.town) },
		{ label: 'Roads', points: from.map((f) => f.road) },
		{ label: 'Priories', points: from.map((f) => f.priory) },
		...(pub.farmers ? [{ label: 'Fields', points: from.map((f) => f.field) }] : [])
	];
}
