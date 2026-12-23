/** What is half-done at your table, for a tutorial step to react to (`tutorial/games/quayside.ts`). */
import type { PublicView } from '#lib/engine/quayside.js';
import type { Building } from './building.svelte.js';
import type { Keeping } from './keeping.svelte.js';
import type { Trade } from './trade.svelte.js';

interface DraftCtx {
	pub: PublicView | null;
	keeping: Keeping;
	building: Building;
	trade: Trade;
	offerSide: 'give' | 'take';
	/** A story is playing. */
	counting: boolean;
}

export function draftOf({ pub, keeping, building, trade, offerSide, counting }: DraftCtx) {
	const { to, give, take } = trade.draft;
	const tradesOf = (cards: readonly number[]) =>
		cards.map((c) => pub?.tileTrades.find(([id]) => id === c)?.[1] ?? -1).filter((t) => t >= 0);
	return {
		keptLots: keeping.keptLots,
		offering: trade.offering,
		offerTo: to,
		offerSide,
		offerGiveLots: [...give.lots],
		offerGiveTrades: tradesOf(give.tiles),
		offerGiveMoney: give.money,
		offerTakeLots: [...take.lots],
		offerTakeTrades: tradesOf(take.tiles),
		tradePick: building.tradePick,
		planned: building.plan.items.map((p) => ({ lot: p.lot, trade: p.trade })),
		counting
	};
}
