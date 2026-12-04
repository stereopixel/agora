/**
 * Offers between players, as every trading game's view sends them (`agora_core::trade`): to one
 * player, or to anyone (`to: null`), who put their name down as takers.
 */
export interface TradeOffer {
	id: number;
	from: number;
	/** `null`: anyone may take it, and `from` chooses among the takers. */
	to: number | null;
	takers: { seat: number }[];
	/** For an offer to anyone: who declined it. */
	declined: number[];
}

/** Whether `seat` may accept (or take) `o`. */
export const openTo = (o: TradeOffer, seat: number) =>
	o.to === null ? seat !== o.from : o.to === seat;

/** Whether `o` waits on `seat`: to it, or to anyone and neither taken nor declined yet. */
export const awaits = (o: TradeOffer, seat: number) =>
	openTo(o, seat) &&
	(o.to === seat || (!o.takers.some((t) => t.seat === seat) && !o.declined.includes(seat)));

/** The offers still on `seat`'s screen: all but those it declined. */
export const shownTo = <O extends TradeOffer>(offers: O[], seat: number) =>
	offers.filter((o) => !o.declined.includes(seat));

/** Someone who'd take an offer to anyone, with what they'd give. */
export interface Taker {
	seat: number;
	give: number[];
}
