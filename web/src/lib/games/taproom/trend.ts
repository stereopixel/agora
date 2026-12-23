/**
 * How the game went, for the results: each evening's points, Thalers and Beer, and what the points
 * were on. All of it from the engine's tally (T11.2). Pure.
 */
import type { PublicView } from '#lib/engine/taproom.js';
import type { BreakdownRow, Trend } from '#lib/screens/Results.svelte';

/** A line per seat, a value per evening. */
export function trendOf(pub: PublicView): Trend | null {
	const evenings = pub.tally?.evenings ?? [];
	if (evenings.length < 2) return null;
	const lines = (key: 'points' | 'thalers' | 'beer') =>
		pub.players.map((_, s) => evenings.map((e) => e[key][s]));
	return {
		title: 'Points as each evening closed',
		short: 'Points',
		labels: evenings.map((_, i) => String(i + 1)),
		values: lines('points'),
		more: [
			{ title: 'Thalers earned each evening', short: 'Thalers', values: lines('thalers') },
			{ title: 'Beer poured each evening', short: 'Beer', values: lines('beer') }
		]
	};
}

export function breakdownOf(pub: PublicView): BreakdownRow[] {
	const worth = pub.players.map((p) => p.worth);
	return [
		{ label: 'Nobles', points: worth.map((w) => w.nobles) },
		{ label: 'Guests', points: worth.map((w) => w.guests) },
		{ label: 'Tavern cards', points: worth.map((w) => w.staff) }
	];
}
