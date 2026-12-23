/** What your own board's parts do when pressed; absent on another's board, and on a phone's view of it. */
import type { ActionItem } from '#lib/design/action.js';
import type { Minister, PlotView } from '#lib/engine/briarwood.js';
import type { MinisterItem } from './ministers.js';

export interface BoardActs {
	/** The action with this id, if your side lists it now. */
	of: (id: string) => ActionItem | undefined;
	/** On a phone's tab: what the step needs comes first, and is thumb-sized. */
	phone: boolean;
	/** Another action is in hand: the board holds still. */
	chosen: boolean;
	minister: (m: Minister) => MinisterItem | null;
	/** The cards the Cult has shown: which can still be used, which is in hand, and a tap on one. */
	revealed: { open: (card: number) => boolean; held: number | null; press: (card: number) => void };
	/** Setting the Company's prices, while it may. */
	prices: { now: [number, number, number]; set: (service: number, price: number) => void } | null;
	/** The Vagabond's quests: which can be done here now, and a press on one. */
	quest: { open: (card: number) => boolean; held: number | null; press: (card: number) => void };
	/** The Corvids' own plots. */
	plots: PlotView[];
}

/** Actions your board's parts stand for: listed there, not again among the buttons. */
export function onBoard(id: string, wide: boolean): boolean {
	if (/^(min[~:]|sway)/.test(id)) return true;
	// a phone keeps its board on a tab of its own: only what needs the board lives there alone
	return wide && /^(build-|stir$|uprise$|scheme-|quest$)/.test(id);
}
