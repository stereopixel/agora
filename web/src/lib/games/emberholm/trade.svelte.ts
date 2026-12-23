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
	affords,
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
	goods: () => readonly string[];
	name: (s: number) => string;
	send: (a: Action) => void;
}

const none = (): Counts => [...ZERO];

export class Trade {
	open = $state(false);
	/** The form trades with the bank rather than a player. */
	bank = $state(false);
	/** Your offers someone turned down, kept until you act on them. */
	refused = $state<Offer[]>([]);
	/** Told when someone turns an offer of yours down (a word on their card). */
	onrefused: ((seat: number) => void) | null = null;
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
			// turned-down offers last the turn they were made in
			void g.pub()?.turn;
			untrack(() => (this.refused = []));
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
		this.bank = this.second;
		this.open = true;
	}
	/** Straight to a trade with the bank. */
	startBank() {
		this.start();
		this.bank = true;
	}
	/** Drops what the form was putting together. */
	cancel() {
		this.open = false;
	}
	/** One more of good `r` on a side of the offer (or that set, or that card, with the bank). */
	add(side: 'give' | 'want', r: number) {
		if (this.bank) {
			if (side === 'give') {
				this.bankGive = r;
				if (this.bankTake === r) this.bankTake = null;
			} else this.bankTake = r;
			return;
		}
		const now = side === 'give' ? this.give : this.want;
		const max = side === 'give' ? this.have[r] : this.wantMax[r];
		if (now[r] >= max) return;
		this.setSide(side, now.map((n, k) => (k === r ? n + 1 : n)) as Counts);
	}
	less(side: 'give' | 'want', r: number) {
		if (this.bank) {
			if (side === 'give') this.bankGive = null;
			else this.bankTake = null;
			return;
		}
		const now = side === 'give' ? this.give : this.want;
		this.setSide(side, now.map((n, k) => (k === r ? Math.max(0, n - 1) : n)) as Counts);
	}
	/** Back into the form with a turned-down offer, to change it. */
	again(o: Offer) {
		this.dismiss(o.id);
		this.start(
			o.to,
			[...o.want] as Counts,
			o.gives.map((n, r) => Math.min(n, this.have[r])) as Counts
		);
	}
	dismiss(id: number) {
		this.refused = this.refused.filter((o) => o.id !== id);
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
		this.open = false;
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
		if (cards) {
			this.g.send({ type: 'bank', good: bankGive, give: cards, take: bankTake });
			this.open = false;
		}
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
	/** Why you can't take an offer (null: you can). */
	cannot(o: Offer): string | null {
		return affords(this.have, o.want) ? null : "You don't hold what it asks for.";
	}
	/** Offers between you and a player, or theirs to anyone: a badge on their card. */
	offersOf(s: number) {
		const me = this.g.me();
		return this.book.ordered.filter((o) => o.from === s || (o.from === me && o.to === s));
	}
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
					for (const s of newDecliners(last, offers, me)) this.onrefused?.(s);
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
						else if (o.to !== null && o.give.every((c) => hand.has(c))) {
							this.refused = [o, ...this.refused];
							this.onrefused?.(o.to);
						}
					}
				}
				last = offers;
			});
		});
	}
}
