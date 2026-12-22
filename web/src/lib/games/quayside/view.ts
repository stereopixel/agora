/**
 * What the Quayside table's state classes read (`keeping`, `building`, `trade`, `changes`): the
 * views and this seat, read reactively through a getter, and how to send a move.
 */
import type { Action, PrivateView, PublicView } from '#lib/engine/quayside.js';

export interface QsView {
	pub: PublicView | null;
	priv: PrivateView | null;
	legal: Action[];
	me: number;
	/** A move is on its way: nothing can be tapped. */
	busy: boolean;
}
export type Send = (action: Action) => Promise<unknown> | void;
