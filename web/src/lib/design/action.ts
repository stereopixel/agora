/** One thing a player could do now, as a row or tile in the game's side: what it makes, costs, and why not. */
import type { CostToken } from './CostChips.svelte';
import type { IconName } from './Icon.svelte';

export interface ActionItem {
	id: string;
	label: string;
	icon?: IconName;
	/** Painted artwork URL for this action (used when `icon` is omitted). */
	art?: string;
	/** Its cost, drawn by the shared `CostChips`. */
	tokens?: readonly CostToken[];
	/** Its cost, drawn by the game itself. */
	cost?: unknown;
	/** A short line under the label instead of a cost ("1 a turn"). */
	note?: string;
	/** What it does, shown when a mouse rests on it. */
	help?: string;
	/** Null: it can be done now. Else why not. */
	why: string | null;
	/** A few words shown on the tile when there's room ("Need 1 grain"); `why` still pops on tap. */
	short?: string;
	/** A mode that's active (a build waiting for its spot on the board). */
	on?: boolean;
	/** Opens something rather than acting (a sheet): shown with a chevron. */
	opens?: boolean;
	/** Apart from the tiles (Trade): full width beside the board, last in a row. */
	aside?: boolean;
	/** Highlight tier override (`primary` adds accent glow even without a cost). */
	emphasis?: 'primary' | 'secondary';
	/** A number badge (cards waiting). */
	badge?: number;
	onclick: () => void;
}
