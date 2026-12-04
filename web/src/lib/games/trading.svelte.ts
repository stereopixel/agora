import { awaits, shownTo, type TradeOffer } from '#lib/engine/trade.js';

/**
 * The offers as this seat sees them, shared by the trading tables: which wait on you and which
 * of yours someone would take. Those you declined are gone from your screen.
 */
export class Trading<O extends TradeOffer> {
	readonly #view: () => { offers: O[]; me: number };
	readonly #name: (seat: number) => string;

	/** `view`: the offers and your seat, read reactively; `name`: a seat's name. */
	constructor(view: () => { offers: O[]; me: number }, name: (seat: number) => string) {
		this.#view = view;
		this.#name = name;
	}

	readonly offers = $derived.by(() => this.#view().offers);
	readonly me = $derived.by(() => this.#view().me);

	/** Offers waiting on you: to you, or to anyone and not yet taken or declined. */
	readonly toMe = $derived(this.offers.filter((o) => awaits(o, this.me)));
	readonly mine = $derived(this.offers.filter((o) => o.from === this.me));
	/** Your offers to anyone that someone would take: pick one. */
	readonly toPick = $derived(this.mine.filter((o) => o.takers.length));
	/** Offers to you first, then yours, then the rest. */
	readonly ordered = $derived([
		...this.toMe,
		...this.mine,
		...shownTo(this.offers, this.me).filter((o) => !this.toMe.includes(o) && o.from !== this.me)
	]);
	/** The prompt's line while someone would take one of yours. */
	readonly pickLine = $derived.by(() => {
		const o = this.toPick[0];
		if (!o) return '';
		// a headline: short enough for a phone (the offer card says the rest)
		return o.takers.length === 1
			? `${this.#name(o.takers[0].seat)} wants your offer`
			: 'Pick who gets your offer';
	});
}

/** Takers of your offers that weren't there `before`: say "X would take your offer". */
export function newTakers<O extends TradeOffer>(before: O[], now: O[], me: number): number[] {
	const out: number[] = [];
	for (const o of now) {
		if (o.from !== me) continue;
		const was = before.find((x) => x.id === o.id);
		if (!was) continue;
		for (const t of o.takers) if (!was.takers.some((x) => x.seat === t.seat)) out.push(t.seat);
	}
	return out;
}

/** Seats that declined one of your offers since `before`: say "X declined your offer". */
export function newDecliners<O extends TradeOffer>(before: O[], now: O[], me: number): number[] {
	return now
		.filter((o) => o.from === me)
		.flatMap((o) => {
			const was = before.find((x) => x.id === o.id);
			return o.declined.filter((s) => !was?.declined.includes(s));
		});
}
