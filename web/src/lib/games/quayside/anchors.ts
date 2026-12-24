/** Where a Quayside story points (lots, cards, tiles) and how it names people. Pure. */
import { voiceOf } from '#lib/audio/cue.js';

export const lotAt = (lot: number) => `[data-lot="${lot}"]`;
export const matAt = (seat: number) => `[data-mat-seat="${seat}"]`;
/**
 * Where a seat's income shows: on your own card under your money (`YourSeat.svelte`), on
 * the others' by their whole score (it is their income); else the card.
 */
export const scoreAt = (seat: number, me: number) => [
	...(seat === me ? [`${matAt(seat)} [data-earned]`] : []),
	`${matAt(seat)} .score`,
	matAt(seat)
];
/** Where a seat's tiles of a trade are: your hand, or their card's tile row; else their card. */
export const tileAt = (seat: number, trade: number, me: number) => [
	...(seat === me ? [`[data-hand] [data-tile="${trade}"]`] : []),
	`${matAt(seat)} [data-tile="${trade}"]`,
	matAt(seat)
];

export interface Names {
	me: number;
	/** "Ada"; "You" for you. */
	name: (seat: number) => string;
}

export const isMe = (n: Names, s: number) => s === n.me;
/** "Ada builds" / "You build". */
export const does = (n: Names, s: number, verb: string, verbs: string) =>
	isMe(n, s) ? `You ${verb}` : `${n.name(s)} ${verbs}`;
export const plural = (k: number, one: string, many = one + 's') => `${k} ${k === 1 ? one : many}`;
export const voice = (s: number, n: Names, seats: number) => voiceOf(s, n.me, seats);
