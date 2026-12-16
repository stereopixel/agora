/**
 * Emberholm's trading (R5): the offer you're putting together, with a player or anyone; bank
 * trades at your best rate; the open offers; and toasts when one of yours is taken, turned down or
 * runs out.
 */
import { untrack } from 'svelte';
import { takeLapsed } from '#lib/engine/trade.js';
import {
	EDITIONS,
	ZERO,
	pickCards,
	total,
	type Action,
	type Counts,
	type Offer,
	type PrivateView,
	type PublicView
} from '#lib/engine/emberholm.js';
import { toast } from '#lib/design/toast.svelte.js';
import { Trading, newDecliners, newTakers } from '../trading.svelte.js';

export interface TradeGet {
	pub: () => PublicView | null;
	priv: () => PrivateView | null;
	me: () => number;
	myTurn: () => boolean;
	busy: () => boolean;
	/** The trade form stays open after sending (wide windows show it beside the board). */
	wide: () => boolean;
	goods: () => readonly string[];
	name: (s: number) => string;
	send: (a: Action) => void;
}

const none = (): Counts => [...ZERO];

export class Trade {
	open = $state(false);
	partner = $state<number | null>(null);
	give = $state<Counts>(none());
	want = $state<Counts>(none());
	bankGive = $state<number | null>(null);
	bankTake = $state<number | null>(null);
	readonly book: Trading<Offer>;

	constructor(private g: TradeGet) {
		this.book = new Trading<Offer>(() => ({ offers: g.pub()?.offers ?? [], me: g.me() }), g.name);
		$effect(() => {
			if (!this.canTrade) this.open = false;
		});
		$effect(() => {
			const list = this.partners;
			untrack(() => {
				if (this.partner !== null && !list.includes(this.partner)) this.partner = null;
				if (this.partner === null && list.length === 1) this.partner = list[0];
			});
		});
		this.watchOffers();
	}

	private readonly phase = $derived.by(() => this.g.pub()?.phase ?? 'laying');
	private readonly have = $derived.by<Counts>(() => this.g.priv()?.counts ?? ZERO);
	/** R3.3: a second turn (large island): no roll, no trading with players either way. */
	readonly second = $derived.by(() => this.g.pub()?.lead != null);
	readonly canTrade = $derived.by(() => {
		const pub = this.g.pub();
		return (
			this.phase === 'main' &&
			!!pub &&
			(this.g.myTurn() || (pub.current !== this.g.me() && !this.second))
		);
	});
	readonly partners = $derived.by(() => {
		const pub = this.g.pub();
		if (!pub || this.second) return [];
		const me = this.g.me();
		return this.g.myTurn() ? [...Array(pub.seats).keys()].filter((s) => s !== me) : [pub.current];
	});
	/** Most of one good anyone can ask for: all the cards of it (R1.6). */
	readonly wantMax = $derived.by(() => {
		const pub = this.g.pub();
		const per = pub ? EDITIONS[pub.island].perResource : 0;
		return this.g.goods().map(() => per);
	});

	start(to: number | null = null, w: Counts = none(), give: Counts = none()) {
		this.partner = to ?? (this.partners.length === 1 ? this.partners[0] : null);
		this.give = give;
		this.want = w;
		this.bankGive = null;
		this.bankTake = null;
		this.open = true;
	}
	/** A side of the offer changed in its picker. R5.2: never the same resource on both sides. */
	setSide(which: 'give' | 'want', next: Counts) {
		const other = [...(which === 'give' ? this.want : this.give)] as Counts;
		next.forEach((n, r) => n > 0 && (other[r] = 0));
		if (which === 'give') [this.give, this.want] = [next, other];
		else [this.want, this.give] = [next, other];
	}
	/** On your turn, `partner` null is anyone (R5.1). */
	readonly offerReady = $derived.by(
		() => (this.partner !== null || this.g.myTurn()) && total(this.give) > 0 && total(this.want) > 0
	);
	sendOffer() {
		const priv = this.g.priv();
		if (!priv || (this.partner === null && !this.g.myTurn())) return;
		const cards = pickCards(priv.hand, this.give);
		if (!cards) return;
		this.g.send({ type: 'offer', to: this.partner, give: cards, want: [...this.want] as Counts });
		this.give = none();
		this.want = none();
		if (!this.g.wide()) this.open = false;
	}

	// ---- the bank ----

	readonly ratios = $derived.by<Counts>(
		() => this.g.pub()?.players[this.g.me()]?.ratios ?? [4, 4, 4, 4, 4, 4, 4, 4]
	);
	readonly bankReady = $derived.by(() => {
		const { bankGive: g, bankTake: t } = this;
		return (
			g !== null &&
			t !== null &&
			g !== t &&
			this.have[g] >= this.ratios[g] &&
			(this.g.pub()?.bank[t] ?? 0) > 0
		);
	});
	sendBank() {
		const priv = this.g.priv();
		const { bankGive, bankTake } = this;
		if (!priv || bankGive === null || bankTake === null) return;
		const w = none();
		w[bankGive] = this.ratios[bankGive];
		const cards = pickCards(priv.hand, w);
		if (cards) this.g.send({ type: 'bank', good: bankGive, give: cards, take: bankTake });
		this.bankGive = null;
		this.bankTake = null;
	}

	// ---- offers ----

	accept(o: Offer) {
		const priv = this.g.priv();
		const cards = priv && pickCards(priv.hand, o.want);
		if (cards) this.g.send({ type: 'accept', id: o.id, give: cards });
	}
	counter(o: Offer) {
		this.g.send({ type: 'decline', id: o.id });
		this.start(o.from, o.gives, o.want.map((n, r) => Math.min(n, this.have[r])) as Counts);
	}
	/** Offers that belong on a player's side of the table: theirs, and yours to them. */
	offersOf(s: number) {
		const me = this.g.me();
		return this.book.ordered.filter((o) => o.from === s || (o.from === me && o.to === s));
	}
	/** Your offers to anyone: they belong to nobody else's side. */
	readonly openOffers = $derived.by(() =>
		this.book.ordered.filter((o) => o.from === this.g.me() && o.to === null)
	);
	canOffer(s: number) {
		const pub = this.g.pub();
		return (
			this.phase === 'main' &&
			!this.second &&
			s !== this.g.me() &&
			(this.g.myTurn() || s === pub?.current) &&
			!this.g.busy()
		);
	}

	/**
	 * Offers of yours that vanished: accepted, or turned down (not those whose cards you spent or
	 * you withdrew); and someone new who'd take one of yours.
	 */
	private watchOffers() {
		const { g } = this;
		let last: Offer[] | null = null;
		$effect(() => {
			const pub = g.pub();
			const offers = pub?.offers;
			const recent = (pub?.events ?? []).slice(-6);
			const hand = new Set((g.priv()?.hand ?? []).map((h) => h.card));
			untrack(() => {
				if (!offers) return;
				const me = g.me();
				if (last && this.phase === 'main') {
					for (const s of newTakers(last, offers, me))
						toast(`${g.name(s)} would take your offer`, 'good');
					for (const s of newDecliners(last, offers, me))
						toast(`${g.name(s)} declined your offer`, 'warn', 4000);
					for (const o of last) {
						if (o.from !== me || offers.some((x) => x.id === o.id)) continue;
						if (takeLapsed(o.id)) {
							toast('Your offer expired: nobody answered in time', 'info', 4000);
							continue;
						}
						const traded = recent.findLast(
							(e) => e.type === 'traded' && e.from === me && (o.to === null || e.to === o.to)
						);
						if (traded?.type === 'traded' && o.to === null) {
							// You chose them: no news.
						} else if (traded?.type === 'traded')
							toast(`${g.name(traded.to)} accepted your offer`, 'good');
						else if (o.to !== null && o.give.every((c) => hand.has(c)))
							toast(`${g.name(o.to)} turned down your offer`, 'warn', 4000);
					}
				}
				last = offers;
			});
		});
	}
}
