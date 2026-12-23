/**
 * Mainline's map and tickets for the table. The rules' side (`rules.json`) is written by the
 * engine's own test; where things sit (`layout.json`) is ours: a true map, its routes curved so
 * each has room, and every name set clear of the tracks. Pure.
 */
import type { Card, Colour } from '#lib/engine/mainline.js';
import layout from './layout.json' with { type: 'json' };
import rules from './rules.json' with { type: 'json' };

export interface Route {
	a: number;
	b: number;
	len: number;
	/** null: grey, any one colour. */
	colour: Colour | null;
	tunnel: boolean;
	/** Locomotive spaces. */
	ferry: number;
	/** The other half of a double route. */
	twin: number | null;
}
export interface Ticket {
	a: number;
	b: number;
	points: number;
}
export interface CityAt {
	x: number;
	y: number;
	/** Where its name goes from it, and which end of the name that is. */
	label: [dx: number, dy: number, anchor: 'start' | 'middle' | 'end'];
}
/** A route's spaces: middle and turn, in board units; `size` is each one's length. */
export interface RouteAt {
	size: number;
	spaces: [x: number, y: number, turn: number][];
}

export const RULES = rules as unknown as {
	cities: string[];
	routes: Route[];
	tickets: Ticket[];
	/** Tickets below this number are long ones. */
	longTickets: number;
	/** Points by length. */
	points: number[];
	trains: number;
	stations: number;
	stationPoints: number;
	expressPoints: number;
	perColour: number;
	locomotives: number;
};
export const LAYOUT = layout as unknown as {
	width: number;
	height: number;
	cities: CityAt[];
	routes: RouteAt[];
};

export const city = (i: number) => RULES.cities[i];
export const routeName = (i: number) => `${city(RULES.routes[i].a)} – ${city(RULES.routes[i].b)}`;
export const ticketName = (i: number) =>
	`${city(RULES.tickets[i].a)} – ${city(RULES.tickets[i].b)}`;
export const isLong = (ticket: number) => ticket < RULES.longTickets;
export const routePoints = (i: number) => RULES.points[RULES.routes[i].len];

export const cardName = (c: Card) => c ?? 'locomotive';
/** "2 red", "1 locomotive", "2 locomotives". */
export const cardsText = (c: Card, n: number) =>
	c ? `${n} ${c}` : `${n} ${n === 1 ? 'locomotive' : 'locomotives'}`;
/** "2 red and 1 locomotive". */
export function payText(cards: readonly Card[]): string {
	const locos = cards.filter((c) => c === null).length;
	const colour = cards.find((c) => c !== null);
	const parts = colour ? [cardsText(colour, cards.length - locos)] : [];
	if (locos) parts.push(cardsText(null, locos));
	return parts.join(' and ');
}

/** What a route is, in a sentence: "3 trains, 4 points. A tunnel: …". */
export function routeText(i: number): string {
	const r = RULES.routes[i];
	const n = `${r.len} ${r.len === 1 ? 'train' : 'trains'}, ${routePoints(i)} ${routePoints(i) === 1 ? 'point' : 'points'}.`;
	if (r.tunnel) return `${n} A tunnel: it may cost up to 3 more cards.`;
	if (r.ferry) return `${n} A ferry: needs ${cardsText(null, r.ferry)}.`;
	return n;
}
