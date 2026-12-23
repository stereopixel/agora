/** What is open to be looked at: a ship, the piles. Nothing here is a move. */

/** A seat's discards, or the supply. */
export type PileTab = number | 'supply';

export class Look {
	ship = $state<number | null>(null);
	pile = $state<PileTab | null>(null);

	openShip = (seat: number) => (this.ship = seat);
	openPile = (tab: PileTab) => {
		this.ship = null;
		this.pile = tab;
	};
}
