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

/** How long an offer may stand unanswered before its sender's client withdraws it. */
export const OFFER_TTL_MS = 45_000;

/** When this page first saw each open offer (the countdown on its card reads it too). */
export const offerSeen = new Map<number, number>();

/**
 * Which of `me`'s offers have stood for `ttl` or longer, and when the next one will. `seen` is
 * the caller's record of when each offer (anyone's) was first seen: it is updated here (new offers
 * added, gone ones dropped). Clocks live here, never in an engine, so replicas stay deterministic: an
 * expiry is an ordinary signed `withdraw`.
 */
export function expiredOffers(
	offers: TradeOffer[],
	me: number,
	seen: Map<number, number>,
	now: number,
	ttl = OFFER_TTL_MS
): { expired: number[]; nextInMs: number | null } {
	for (const id of [...seen.keys()]) if (!offers.some((o) => o.id === id)) seen.delete(id);
	const expired: number[] = [];
	let nextInMs: number | null = null;
	for (const o of offers) {
		const since = seen.get(o.id) ?? now;
		seen.set(o.id, since);
		if (o.from !== me) continue;
		const left = since + ttl - now;
		if (left <= 0) expired.push(o.id);
		else nextInMs = nextInMs === null ? left : Math.min(nextInMs, left);
	}
	return { expired, nextInMs };
}

/** Ids of offers withdrawn because they stood too long, until a table has told its player. */
const lapsed = new Set<number>();
export const markLapsed = (id: number) => void lapsed.add(id);
/** Whether offer `id` expired (and forgets it): the table says so instead of "turned down". */
export const takeLapsed = (id: number) => lapsed.delete(id);
