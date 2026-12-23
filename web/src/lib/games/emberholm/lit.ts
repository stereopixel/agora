/** What a trade would take from your hand, for those cards to light up. Pure. */
import type { Offer } from '#lib/engine/emberholm.js';

export interface LitCtx {
	/** The trade being put together, if it is open. */
	trade: {
		open: boolean;
		bank: boolean;
		give: readonly number[];
		partner: number | null;
		bankGive: number | null;
		ratios: readonly number[];
	};
	/** Else the offer you point at, or the one open in the panel. */
	offer: Offer | null;
	/** The offers waiting on your answer. */
	waitingOn: { has(id: number): boolean };
	me: number;
}

/** By good: whose colour it lights in, and what it says. */
export function tradeLit({ trade, offer, waitingOn, me }: LitCtx) {
	const out = new Map<number, { seat: number; text: string }>();
	const mark = (counts: readonly number[], seat: number) =>
		counts.forEach((n, r) => n && out.set(r, { seat, text: `Give ${n}` }));
	if (trade.open) {
		if (!trade.bank) mark(trade.give, trade.partner ?? me);
		else if (trade.bankGive !== null)
			out.set(trade.bankGive, { seat: me, text: `Give ${trade.ratios[trade.bankGive]}` });
	} else if (offer?.from === me) mark(offer.gives, offer.to ?? me);
	else if (offer && (offer.to === me || (offer.to === null && waitingOn.has(offer.id))))
		mark(offer.want, offer.from);
	return out;
}
