/**
 * Trading at a Quayside table, from this seat: the offers (`Trading`), the offer being made, and
 * what became of yours (accepted, turned down, lapsed: the game keeps no record of declines, so
 * this seat's view explains them). Create it while the table starts (it owns `$effect`s).
 */
import { untrack } from 'svelte';
import { takeLapsed } from '#lib/engine/trade.js';
import { pickTiles, type Action, type Offer } from '#lib/engine/quayside.js';
import { toast } from '#lib/design/toast.svelte.js';
import { Trading, newDecliners, newTakers } from '../trading.svelte.js';
import { toggle } from '../staged.js';
import { draftAction, emptyBundle, type Draft } from './OfferForm.svelte';
import { cannotAccept, fateOf, validOffer, type Refused } from './table.logic.js';
import type { QsView, Send } from './view.js';

export class Trade {
	readonly #view: () => QsView;
	readonly #send: Send;
	readonly #name: (seat: number) => string;
	readonly book: Trading<Offer>;
	/** The offer being made. */
	draft = $state<Draft>({ to: null, give: emptyBundle(), take: emptyBundle() });
	/** An offer is being made. */
	offering = $state(false);
	/** Your offers turned down this year, newest first. */
	turnedDown = $state<Refused[]>([]);
	/**
	 * Turned-down offers still shown in your Offers, stamped, until you dismiss them, offer again,
	 * or trading ends: a refusal is never only a toast (docs/ui-standard.md).
	 */
	refused = $state<Refused[]>([]);
	/** Someone said no to your offer (`seat`): the table tells it on their card and sounds it. */
	onrefused: ((seat: number) => void) | null = null;
	/** Offers this seat withdrew or declined itself: their vanishing needs no notice. */
	readonly #settledByMe = new Set<number>();
	/** The offer a counter-offer answers: declined once the counter is sent, not before. */
	#countering: number | null = null;

	constructor(view: () => QsView, send: Send, name: (seat: number) => string) {
		this.#view = view;
		this.#send = send;
		this.#name = name;
		this.book = new Trading<Offer>(
			() => ({ offers: view().pub?.offers ?? [], me: view().me }),
			name
		);
		$effect(() => {
			if (this.#view().pub?.phase !== 'trading') {
				this.offering = false;
				this.refused = [];
			}
		});
		this.#explainVanished();
	}

	readonly done = $derived.by(() => {
		const { pub, me } = this.#view();
		return pub?.done[me] ?? false;
	});
	/** Offers waiting on you to answer or pick. */
	readonly waiting = $derived.by(() => this.book.toMe.length + this.book.toPick.length);

	/** Offers from `seat`, and yours to them. */
	between(seat: number) {
		const me = this.book.me;
		return this.book.ordered.filter((o) => o.from === seat || (o.from === me && o.to === seat));
	}
	valid(o: Offer) {
		return validOffer(this.#view().pub, o);
	}
	/** Your tiles that meet what an offer to anyone asks (null: you lack one). */
	tilesFor(o: Offer) {
		const { pub, me } = this.#view();
		return pickTiles(pub?.tiles[me] ?? [], o.take.trades);
	}
	/** Why you can't accept `o`, or null. */
	cannot(o: Offer) {
		const { pub, me } = this.#view();
		return cannotAccept(pub, me, o, o.to === null ? this.tilesFor(o) : []);
	}
	/** Remember moves that settle an offer, so its vanishing needs no notice. */
	settle(action: Action) {
		if (action.type === 'decline' || action.type === 'withdraw' || action.type === 'choose')
			this.#settledByMe.add(action.id);
	}
	accept(o: Offer) {
		if (o.to !== null) return this.#send({ type: 'accept', id: o.id, tiles: [] });
		const tiles = this.tilesFor(o);
		if (tiles) void this.#send({ type: 'accept', id: o.id, tiles });
	}

	start(d: Partial<Draft> = {}) {
		this.draft = { to: null, give: emptyBundle(), take: emptyBundle(), ...d };
		this.#countering = null;
		this.offering = true;
	}
	cancel() {
		this.offering = false;
	}
	counter(o: Offer) {
		if (o.to === null) {
			// To anyone: answer its sender directly with the tiles it asked for, if you have them.
			const give = { ...emptyBundle(), money: o.take.money, tiles: this.tilesFor(o) ?? [] };
			this.start({ to: o.from, give, take: { ...o.give } });
		} else this.start({ to: o.from, give: { ...o.take }, take: { ...o.give } });
		this.#countering = o.id;
	}
	/** Takes a turned-down offer off your Offers. */
	dismiss(id: number) {
		this.refused = this.refused.filter((r) => r.offer.id !== id);
	}
	again(o: Offer) {
		this.dismiss(o.id);
		this.turnedDown = this.turnedDown.filter((t) => t.offer.id !== o.id);
		this.start({ to: o.to, give: { ...o.give }, take: { ...o.take } });
	}
	async send(d: Draft) {
		this.offering = false;
		const answering = this.#countering;
		this.#countering = null;
		if (answering !== null && this.#view().pub?.offers.some((o) => o.id === answering))
			await this.#send({ type: 'decline', id: answering });
		await this.#send(draftAction(d));
	}
	/** A lot tapped while making an offer: yours goes in what you give, theirs in what you want. */
	addLot(lot: number) {
		const { pub, me } = this.#view();
		const owner = pub?.lots[lot].owner ?? null;
		const d = this.draft;
		if (owner === null) return;
		if (owner === me) this.draft = { ...d, give: { ...d.give, lots: toggle(d.give.lots, lot) } };
		else if (owner === d.to)
			this.draft = { ...d, take: { ...d.take, lots: toggle(d.take.lots, lot) } };
		else this.draft = { to: owner, give: d.give, take: { ...emptyBundle(), lots: [lot] } };
	}
	/** A lot tapped while not making an offer: start one for it. */
	offerFor(lot: number) {
		const { pub, me } = this.#view();
		const owner = pub?.lots[lot].owner ?? null;
		if (owner === me) this.start({ give: { ...emptyBundle(), lots: [lot] } });
		else if (owner !== null) this.start({ to: owner, take: { ...emptyBundle(), lots: [lot] } });
	}

	/** Toasts for offers that vanish, and the year's turned-down list. */
	#explainVanished() {
		let last: Offer[] | null = null;
		let lastDeals = 0;
		$effect(() => {
			const pub = this.#view().pub;
			const offers = pub?.offers;
			const deals = pub?.deals ?? [];
			const year = pub?.year ?? 0;
			const trading = pub?.phase === 'trading';
			untrack(() => {
				const me = this.#view().me;
				const name = this.#name;
				this.turnedDown = this.turnedDown.filter((t) => t.year === year);
				if (!offers) return;
				if (last && trading) {
					const dealt = new Set(deals.slice(lastDeals).map((d) => d.offer.id));
					for (const o of last) {
						if (offers.some((x) => x.id === o.id) || this.#settledByMe.has(o.id)) continue;
						if (o.from === me) {
							const deal = deals.find((d) => d.offer.id === o.id);
							const fate = fateOf(o, {
								timedOut: takeLapsed(o.id),
								dealt: !!deal,
								valid: this.valid(o)
							});
							if (fate === 'expired') toast('Your offer expired: nobody answered in time', 'info');
							else if (deal) toast(`${name(deal.offer.to ?? 0)} accepted your offer`, 'good');
							else if (fate === 'lapsed')
								toast(
									`Your offer to ${o.to === null ? 'anyone' : name(o.to)} lapsed: it can't be met any more`,
									'info'
								);
							else if (o.to !== null) {
								toast(`${name(o.to)} turned down your offer`, 'warn', 4500);
								this.turnedDown = [{ offer: o, year }, ...this.turnedDown];
								this.refused = [{ offer: o, year }, ...this.refused];
								this.onrefused?.(o.to);
							}
						} else if (o.to === me && !dealt.has(o.id) && this.valid(o)) {
							toast(`${name(o.from)} withdrew their offer`, 'info');
						}
					}
					for (const s of newTakers(last, offers, me))
						toast(`${name(s)} would take your offer`, 'good');
					for (const s of newDecliners(last, offers, me)) {
						toast(`${name(s)} declined your offer`, 'warn', 4000);
						this.onrefused?.(s);
					}
				}
				last = offers;
				lastDeals = deals.length;
			});
		});
	}
}
