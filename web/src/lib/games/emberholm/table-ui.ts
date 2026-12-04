/**
 * What the Emberholm table asks of an expansion's controller (Ashfleet's `AshUi`, Tidewild's
 * `TideUi`): the board picks it has in progress and what a tap does. The table routes board
 * taps to whichever controller has a `target`, and clears the others; one pick at a time.
 */
export interface TableUi {
	/** A board pick in progress (null: none), so taps go to this controller. */
	readonly target: unknown;
	readonly corners: number[];
	readonly sides: number[];
	readonly hexes: number[];
	oncorner(c: number): void;
	onside(s: number): void;
	onhex(h: number): void;
	/** What the prompt says while the pick is in progress (null: nothing in progress). */
	readonly prompt: string | null;
	/** What a tap on a highlighted hex or side does (screen readers). */
	readonly hexLabel: string;
	readonly sideLabel: string;
	clear(): void;
}
