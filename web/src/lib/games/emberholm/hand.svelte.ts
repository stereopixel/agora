/**
 * What you do with your own hand in Emberholm: give up half on a 7 (R4.3), play development cards
 * (R8: picking two resources for a good harvest, one for corner the market), show relics to win,
 * and Tidewild's ember-vein picks (T4.2).
 */
import {
	ZERO,
	pickCards,
	total,
	type Action,
	type Counts,
	type DevCard,
	type PrivateView,
	type PublicView
} from '#lib/engine/emberholm.js';
import { cyclePick, pickList } from './picks.js';

export interface HandGet {
	pub: () => PublicView | null;
	priv: () => PrivateView | null;
	legal: () => Action[];
	me: () => number;
	myTurn: () => boolean;
	send: (a: Action) => void;
}

type Choosing = { card: number; dev: 'harvest' | 'corner'; picks: Counts };
const none = (): Counts => [...ZERO];

export class Hand {
	discarding = $state<Counts>(none());
	choosing = $state<Choosing | null>(null);
	/** A development card opened to read (`CardDetail`), by card. */
	viewingDev = $state<number | null>(null);
	veinPicks = $state<Counts>(none());

	constructor(private g: HandGet) {
		$effect(() => {
			if (!this.owe) this.discarding = none();
		});
		$effect(() => {
			if (!this.veinOwed) this.veinPicks = none();
		});
	}

	readonly have = $derived.by<Counts>(() => this.g.priv()?.counts ?? ZERO);

	// ---- a 7: discards ----

	readonly owe = $derived.by(() => this.g.pub()?.players[this.g.me()]?.discard ?? 0);
	/** A tap on a tile of your hand on a 7: one more to give up, back to none after all of it. */
	toggleDiscard(r: number) {
		this.discarding = cyclePick(this.discarding, r, this.have, this.owe);
	}
	discard() {
		const priv = this.g.priv();
		const cards = priv && pickCards(priv.hand, this.discarding);
		if (cards && cards.length === this.owe) this.g.send({ type: 'discard', cards });
	}

	// ---- development cards ----

	playable(d: DevCard) {
		return (
			d.dev !== null &&
			d.dev !== 'relic' &&
			this.g.legal().some((a) => a.type === 'play' && a.card === d.card)
		);
	}
	play(d: DevCard) {
		if (!this.playable(d) || !d.dev) return;
		if (d.dev === 'harvest' || d.dev === 'corner')
			this.choosing = { card: d.card, dev: d.dev, picks: none() };
		else this.g.send({ type: 'play', card: d.card, dev: d.dev, resources: [] });
	}
	/** Plays the card with this id as your hand has it now (the reader may be closing). */
	playById(card: number) {
		const d = this.g.priv()?.devs.find((x) => x.card === card);
		if (d) this.play(d);
	}
	readonly openDev = $derived.by(
		() => this.g.priv()?.devs.find((d) => d.card === this.viewingDev) ?? null
	);
	/** Why a development card can't be played now (R8.2). */
	devWhy(d: DevCard): string | null {
		if (this.playable(d)) return null;
		if (!this.g.myTurn()) return 'Only on your turn.';
		if (d.fresh) return 'Not the turn you bought it.';
		if (this.g.pub()?.devPlayed) return 'You have already played a card this turn.';
		return 'Not right now: finish what the turn asks first.';
	}
	/** Harvest takes two from the bank, corner names one: picked, then confirmed. */
	readonly choosingNeed = $derived.by(() => (this.choosing?.dev === 'harvest' ? 2 : 1));
	confirmChoosing() {
		const c = this.choosing;
		if (!c || total(c.picks) !== this.choosingNeed) return;
		this.choosing = null;
		this.g.send({ type: 'play', card: c.card, dev: c.dev, resources: pickList(c.picks) });
	}
	readonly relics = $derived.by(() =>
		(this.g.priv()?.devs ?? []).filter((d) => d.dev === 'relic').map((d) => d.card)
	);
	readonly canClaim = $derived.by(() => this.g.legal().some((a) => a.type === 'claim'));
	claim() {
		this.g.send({ type: 'claim', relics: this.relics });
	}

	// ---- Tidewild: ember veins ----

	/** T4.2: resources you're still to take from an ember vein. */
	readonly veinOwed = $derived.by(() => this.g.pub()?.tidewild?.pick?.[this.g.me()] ?? 0);
	takeVein() {
		const goods = pickList(this.veinPicks);
		this.veinPicks = none();
		this.g.send({ type: 'tide', act: { type: 'pick', goods } });
	}
}
