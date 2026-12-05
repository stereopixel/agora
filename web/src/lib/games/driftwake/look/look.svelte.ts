/** What is open to be looked at: a card or contract, a ship, a pile. Nothing here is a move. */
import type { Reading } from '../ReadSheet.svelte';

/** A seat's discards, or the supply. */
export type PileTab = number | 'supply';

export class Look {
	reading = $state<Reading | null>(null);
	ship = $state<number | null>(null);
	pile = $state<PileTab | null>(null);

	read = (reading: Reading) => (this.reading = reading);
	openShip = (seat: number) => (this.ship = seat);
	openPile = (tab: PileTab) => {
		this.ship = null;
		this.pile = tab;
	};
}
