import type { SeatRecord } from './store.js';

/** Seats touched in the last day are offered for rejoining (the store keeps them a week). */
const REJOIN_LISTED_MS = 24 * 3600 * 1000;

export interface OngoingSeat {
	code: string;
	game: string;
	/** A practice table (you and bots, this browser alone). */
	practice: boolean;
}

/** The saved seats the home page offers a way back to. */
export function ongoingSeats(records: SeatRecord[], now: number): OngoingSeat[] {
	return records
		.filter((r) => !r.over && now - r.updated < REJOIN_LISTED_MS)
		.map((r) => ({ code: r.code, game: r.game, practice: r.practice === true }));
}
