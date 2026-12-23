/** How the game went, for the results. Pure. */
import type { PublicView } from '#lib/engine/mainline.js';
import type { BreakdownRow, Trend } from '#lib/screens/Results.svelte';

/** Route points round by round (`history` has every turn), then the final totals. */
export function trendOf(pub: PublicView): Trend | null {
	const seats = pub.players.length;
	const rounds = pub.history.filter((_, i) => i % seats === seats - 1);
	const last = pub.history.at(-1);
	if (last && rounds.at(-1) !== last) rounds.push(last);
	if (rounds.length < 2) return null;
	const labels = ['Start', ...rounds.map((_, i) => String(i + 1))];
	const values = pub.players.map((_, s) => [0, ...rounds.map((r) => r[s])]);
	if (!pub.finals.length) return { title: 'Route points each round', labels, values };
	return {
		title: 'Points each round, then tickets and bonuses',
		short: 'Points',
		labels: [...labels, 'End'],
		values: values.map((v, s) => [...v, pub.finals[s].total])
	};
}

export function breakdownOf(pub: PublicView): BreakdownRow[] {
	const f = pub.finals;
	if (!f.length) return [];
	return [
		{ label: 'Routes', points: f.map((x) => x.routes) },
		{ label: 'Tickets', points: f.map((x) => x.tickets.total) },
		{ label: 'Stations left', points: f.map((x) => x.stations) },
		{ label: 'Longest line', points: f.map((x) => x.express) }
	];
}
