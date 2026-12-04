/**
 * Where things fly to and from: the points a table's `Flights` need. A seat's mat carries
 * `data-mat-seat`; a game tags what changed on it (a tile, a card row) with its own `data-*`.
 */
import { centre, type Point } from './Flights.svelte';

/** The centre of the first element matching `selector` that is on screen. */
export function pointOf(selector: string): Point | null {
	for (const el of document.querySelectorAll(selector)) {
		const p = centre(el);
		if (p) return p;
	}
	return null;
}

/** The centre of seat `seat`'s mat (the player's, or the opponent's in the rail or strip). */
export const seatPoint = (seat: number) => pointOf(`[data-mat-seat="${seat}"]`);

/** The first of `selectors` on screen, else the seat's mat. */
export const landingFor = (seat: number, ...selectors: string[]): Point | null => {
	for (const s of selectors) {
		const p = pointOf(s);
		if (p) return p;
	}
	return seatPoint(seat);
};
