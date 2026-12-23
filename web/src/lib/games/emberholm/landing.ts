/** Who a landing of the fleet is about (A6.3, A6.4), from the table just before it. Pure. */
import type { PublicView } from '#lib/engine/emberholm.js';

export interface Landing {
	fleet: number;
	island: number;
	held: boolean;
	/** Every seat's guard strength when it landed: every guard is idle after it. */
	defenders: { seat: number; strength: number }[];
	/** The active guards that made it up, strongest first within a seat. */
	guards: { seat: number; rank: number }[];
	/** Held: the strongest (a Shield for one, a progress card each when tied). */
	winners: number[];
	/** Lost: the weakest with a city to lose; each loses one. */
	losers: number[];
	outcome: 'shield' | 'draw' | 'pillage' | 'none';
}

export function landingOf(
	e: { fleet: number; island: number; held: boolean },
	was: PublicView
): Landing {
	const a = was.ashfleet;
	const defenders = (a?.players ?? []).map((p, seat) => ({ seat, strength: p.strength }));
	const cities = Array<number>(was.seats).fill(0);
	was.buildings.forEach((b, c) => {
		if (b?.city && !a?.metropolises.includes(c)) cities[b.owner]++;
	});
	const { fleet, island, held } = e;
	const guards = (a?.guards ?? [])
		.flatMap((g) => (g?.active ? [{ seat: g.owner, rank: g.rank }] : []))
		.sort((x, y) => x.seat - y.seat || y.rank - x.rank);
	const base = { fleet, island, held, defenders, guards, winners: [], losers: [] };
	if (held) {
		const best = Math.max(0, ...defenders.map((d) => d.strength));
		const winners = best ? defenders.filter((d) => d.strength === best).map((d) => d.seat) : [];
		const outcome = winners.length === 1 ? 'shield' : winners.length ? 'draw' : 'none';
		return { ...base, winners, outcome };
	}
	const exposed = defenders.filter((d) => cities[d.seat] > 0);
	const least = Math.min(...exposed.map((d) => d.strength));
	const losers = exposed.filter((d) => d.strength === least).map((d) => d.seat);
	return { ...base, losers, outcome: losers.length ? 'pillage' : 'none' };
}
