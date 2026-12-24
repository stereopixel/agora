/** Where a Driftwake story lands: selectors measured again on every frame (docs/motion.md). Pure. */
export const matAt = (seat: number) => `[data-mat-seat="${seat}"]`;
export const laneAt = (seat: number) => [`[data-lane="${seat}"] .played`, matAt(seat)];
export const riskAt = (seat: number) => `[data-lane="${seat}"] .risk`;
export const statAt = (seat: number, id: string) => [
	`${matAt(seat)} [data-stat="${id}"]`,
	matAt(seat)
];
/**
 * What a player's receipt hangs by: their card. Yours down the side would reach over the next
 * player's name and Prestige, so it hangs by the heading under it, clear of both.
 */
export const receiptAt = (seat: number, me: number) => [
	...(seat === me ? ['aside[data-region="me"] .card > :first-child'] : []),
	matAt(seat)
];
/** The contract being flown, and one of the things it pays on it. */
export const MISSION = '[data-mission]';
export const paysAt = (what: string) => [`${MISSION} [data-pays="${what}"]`, MISSION];
/** Lit whole while the board shows something of its own: dimmed, the dice would be hard to read. */
export const BOARD = '[data-region="board"]';
