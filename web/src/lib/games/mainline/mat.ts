/** A seat's figures at a Mainline table, from the public view. Pure. */
import type { SeatStat } from '#lib/design/table/YourCard.svelte';
import type { Mat } from '#lib/design/table/mat.js';
import type { PublicView } from '#lib/engine/mainline.js';
import { RULES } from './data.js';
import { paint } from './paint.js';
import { MS } from './symbols.js';

const figures = (pub: PublicView, seat: number) => {
	const p = pub.players[seat];
	return [
		{
			id: 'train',
			value: p.trains,
			tip: 'Trains left. At 2 or fewer, everyone gets one last turn.'
		},
		{
			id: 'station',
			value: RULES.stations - p.stations.length,
			tip: `Stations left: ${RULES.stationPoints} points each at the end.`
		},
		{ id: 'card', value: p.hand, tip: 'Train cards in hand. There is no limit.' },
		{ id: 'ticket', value: p.tickets, tip: 'Tickets kept, secret until the end.' }
	] as const;
};
/** The thing itself, as it lies on the table. */
const picture = (id: 'train' | 'station' | 'card' | 'ticket', seat: number, root?: string) =>
	({
		train: { pic: paint.train(seat, root), wide: 2.9 },
		station: { pic: paint.station(seat, root) },
		card: { pic: paint.mini('card', root), wide: 1.5 },
		ticket: { pic: paint.mini('ticket', root), wide: 1.5 }
	})[id];
const label = (id: keyof (typeof MS)['of'], n: number) => MS.of[id].name[n === 1 ? 0 : 1];

/**
 * `final`: the end has been told, so the score is the final one. `brief`: a phone's narrow card, which
 * leaves out the stations (they stand on the map).
 */
export function matFor(
	pub: PublicView,
	seat: number,
	final = true,
	brief = false,
	root?: string,
	/** The score as far as the end has been counted. */
	soFar?: number
): Mat {
	const p = pub.players[seat];
	return {
		seat,
		score: soFar ?? (final ? pub.finals[seat]?.total : undefined) ?? p.points,
		scoreLabel: 'points',
		scoreNote:
			final && pub.finals.length ? 'Final points' : 'Points from routes; tickets count at the end.',
		piles: [],
		stats: figures(pub, seat)
			.filter((f) => !brief || f.id !== 'station')
			.map((f) => ({
				id: f.id,
				value: f.value,
				label: label(f.id, f.value),
				explain: f.tip,
				...picture(f.id, seat, root)
			})),
		badges: []
	};
}

/** Your own figures: your cards and tickets are in full below them. */
export const myStats = (pub: PublicView, seat: number, root?: string): SeatStat[] =>
	figures(pub, seat)
		.slice(0, 2)
		.map((f) => ({
			id: f.id,
			value: f.value,
			label: `${label(f.id, f.value)} left`,
			tip: f.tip,
			...picture(f.id, seat, root)
		}));
