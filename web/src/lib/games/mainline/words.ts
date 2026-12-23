/** What the bar says at a Mainline table. Pure. */
import type { Action, PublicView } from '#lib/engine/mainline.js';
import { city, routeName, routeText } from './data.js';
import type { Mode } from './marks.js';

export interface Ctx {
	pub: PublicView;
	me: number;
	legal: readonly Action[];
	mode: Mode;
	route: number | null;
	city: number | null;
	/** Why `route` can't be built whatever your cards. */
	barred?: string | null;
	/** Tickets picked so far, and the fewest to keep. */
	picked: number;
	least: number;
}
const can = (c: Ctx, type: Action['type']) => c.legal.some((a) => a.type === type);
const takes = (c: Ctx) => can(c, 'takeRow') || can(c, 'takeDeck');

export function headline(c: Ctx): string {
	const { pub } = c;
	if (pub.phase === 'firstTickets') return 'Keep at least 2 tickets';
	if (pub.phase === 'tickets')
		return `Keep at least ${c.least === 1 ? '1 ticket' : `${c.least} tickets`}`;
	if (pub.phase === 'tunnel' && pub.dig) {
		const n = pub.dig.extra;
		return can(c, 'payTunnel')
			? `${n} more ${n === 1 ? 'card' : 'cards'} to get through`
			: 'You can’t get through';
	}
	if (c.route !== null) return routeName(c.route);
	if (c.city !== null) return `A station in ${city(c.city)}`;
	if (c.mode === 'tickets') return 'Draw tickets?';
	if (c.mode === 'route') return 'Which route?';
	if (c.mode === 'station') return 'Which city?';
	if (pub.drawn) return 'Take one more card';
	if (can(c, 'pass')) return 'Nothing left to draw';
	if (takes(c)) return 'Your turn: choose one action';
	return 'Your turn';
}

export function hint(c: Ctx): string {
	const { pub } = c;
	if (pub.phase === 'firstTickets')
		return 'Each one wins its points if you join its cities, and loses them if not.';
	if (pub.phase === 'tickets') return 'The others go under the pile.';
	if (pub.phase === 'tunnel' && pub.dig)
		return can(c, 'payTunnel')
			? `${routeName(pub.dig.route)}. Taking your cards back ends your turn.`
			: `${routeName(pub.dig.route)}. Your cards come back to your hand.`;
	if (c.route !== null) return c.barred ?? routeText(c.route);
	if (c.city !== null)
		return 'At the end it lets you use one route of another player into this city.';
	if (c.mode === 'route')
		return can(c, 'claim')
			? 'Your cards pay for the marked ones. Tap any other to see what it needs.'
			: 'Your cards pay for none yet. Tap one to see what it needs.';
	if (c.mode === 'station') return 'Any city with no station.';
	if (c.mode === 'tickets')
		return 'It is your whole turn. Keep at least 1: each one you don’t finish loses its points.';
	const last = pub.last !== null ? 'Your last turn. ' : '';
	if (pub.drawn) return 'A face-up locomotive can’t be your second card.';
	if (takes(c))
		return `${last}Take 2 cards, draw tickets, or build. A face-up locomotive counts as both cards.`;
	return last.trim();
}

/** A rival's card says what they are at. */
export function seatStatus(pub: PublicView, seat: number): string | null {
	if (pub.phase === 'firstTickets')
		return pub.chosen.includes(seat) ? 'Tickets chosen' : 'Choosing tickets';
	if (pub.current !== seat) return null;
	if (pub.phase === 'tunnel') return 'In a tunnel';
	if (pub.phase === 'tickets') return 'Choosing tickets';
	return null;
}
