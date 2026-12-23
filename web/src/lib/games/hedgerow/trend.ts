/** How the game went, for the results. Pure. */
import type { PublicView } from '#lib/engine/hedgerow.js';
import type { BreakdownRow, Trend } from '#lib/screens/Results.svelte';

/** Points on the table after each round, then the final totals with the studies. */
export function trendOf(pub: PublicView): Trend | null {
	if (pub.history.length < 2) return null;
	const values = pub.players.map((_, s) => [0, ...pub.history.map((r) => r[s] ?? 0)]);
	const labels = ['Start', ...pub.history.map((_, i) => `Round ${i + 1}`)];
	if (!pub.finals.length) return { title: 'Points after each round', labels, values };
	return {
		title: 'Points after each round, then the studies',
		short: 'Points',
		labels: [...labels, 'Studies'],
		values: values.map((v, s) => [...v, pub.finals[s].total])
	};
}

export function breakdownOf(pub: PublicView): BreakdownRow[] {
	const f = pub.finals;
	if (!f.length) return [];
	return [
		{ label: 'Birds', points: f.map((x) => x.birds) },
		{ label: 'Field studies', points: f.map((x) => x.studies.reduce((n, s) => n + s.points, 0)) },
		{ label: 'Surveys', points: f.map((x) => x.surveys) },
		{ label: 'Eggs', points: f.map((x) => x.eggs) },
		{ label: 'Stored food', points: f.map((x) => x.stored) },
		{ label: 'Tucked cards', points: f.map((x) => x.tucked) }
	];
}
