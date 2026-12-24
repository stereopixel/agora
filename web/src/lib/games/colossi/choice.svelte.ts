/**
 * The card you are choosing at a Colossi table and what it will be used for. The engine's `legal`
 * says what is allowed; this only gathers a pick and sends it. A pick is sealed: once sent it can't
 * be taken back, and nobody sees it until everyone has chosen.
 */
import type { Action, PrivateView } from '#lib/engine/colossi.js';
import { marksFor, waysFor, type Deed, type Way } from './marks.js';

export interface ChoiceOptions {
	priv: () => PrivateView | null;
	legal: () => Action[];
	play: (a: Action) => void | Promise<void>;
}

export class Choice {
	readonly #o: ChoiceOptions;
	card = $state<number | null>(null);
	/** Which of its ways each deed pays. */
	way = $state<Record<Deed, number>>({ build: 0, raise: 0, sell: 0 });
	/** All the ways are listed, the dearer ones too. */
	more = $state(false);
	#sent = $state.raw<{ card: number; deed: Deed } | null>(null);

	constructor(o: ChoiceOptions) {
		this.#o = o;
	}

	readonly legal = $derived.by(() => this.#o.legal());
	/** What you sent, until everyone's picks are shown; nothing while you may still choose. */
	readonly sent = $derived.by(() => (this.legal.length ? null : this.#sent));
	readonly held = $derived.by(() => this.#o.priv()?.hand.find((h) => h.card === this.card) ?? null);
	readonly marks = $derived.by(() => marksFor(this.legal, this.card));

	ways = (deed: Deed): Way[] => waysFor(this.legal, this.card, deed);
	/** The way picked for a deed. */
	paying = (deed: Deed): Way | null =>
		this.ways(deed)[this.way[deed]] ?? this.ways(deed)[0] ?? null;

	/** How many of a deed's ways are worth choosing from; the rest are dearer. */
	plain = (deed: Deed): number => {
		const priv = this.#o.priv();
		const offer = deed === 'raise' ? priv?.raise : deed === 'build' ? this.held?.offer : null;
		return offer ? offer.pays.length + (offer.gift ? 1 : 0) : 1;
	};

	reset() {
		this.card = null;
		this.more = false;
		this.way = { build: 0, raise: 0, sell: 0 };
		this.#sent = null;
	}
	/** A tap on a card: pick it, or put it back. */
	tap(card: number) {
		if (!this.legal.length) return;
		const same = this.card === card;
		this.reset();
		if (!same) this.card = card;
	}
	do(deed: Deed) {
		const { card, held } = this;
		const way = this.paying(deed);
		if (card === null || !way) return;
		this.#sent = { card, deed };
		if (deed === 'sell') void this.#o.play({ type: 'sell', card });
		else if (deed === 'raise') void this.#o.play({ type: 'raise', card, pay: way.pay });
		else if (held?.building != null)
			void this.#o.play({ type: 'build', card, building: held.building, ...way });
	}
	side = (side: number) => void this.#o.play({ type: 'side', side });
}
