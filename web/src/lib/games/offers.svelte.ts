/**
 * Where offers show (docs/ui-standard.md tenet 5): one home each, and your side of the table never
 * moves for them. On a wide screen the trade panel over the board's right margin holds them while
 * trading, from the first offer on (with none, nothing covers the board): each folded to what it
 * moves, one open with its answers (those waiting on you come first, and the first of them opens
 * on its own). Making an offer opens the form in the same panel; × folds it to a chip in the same
 * corner. On a phone they sit in the sheet's Offers tab, there all through trading.
 *
 * Also the word a player says for a moment when they turn your offer down ("No thanks" on their
 * card). Create it while the table starts (it owns `$effect`s).
 */
import { tick } from 'svelte';
import type { TradeOffer } from '#lib/engine/trade.js';
import type { Trading } from './trading.svelte.js';

/** How long "No thanks" stays on a card. */
const SAY_MS = 3200;

/** The game's trading, as far as the panel needs it. */
export interface OffersFrom<O extends TradeOffer> {
	readonly book: Trading<O>;
	/** Turned-down offers kept in the list until acted on. */
	readonly refused: readonly unknown[];
	/** Drops the offer being made. */
	cancel(): void;
}

export interface OffersAt {
	/** The wide layout (the panel over the board) is in use. */
	wide: boolean;
	trading: boolean;
	busy: boolean;
	/** An offer is being made. */
	composing: boolean;
	motion: number;
}

export class Offers<O extends TradeOffer> {
	readonly #trade: OffersFrom<O>;
	readonly #at: () => OffersAt;
	/** The panel folded to its chip. */
	folded = $state(false);
	/** The offer you opened in the list (-1: you folded them all); the rest stay folded. */
	chosen = $state<number | null>(null);
	/** Seats saying "No thanks" right now. */
	saying = $state<Record<number, boolean>>({});
	readonly #sayTimers = new Map<number, ReturnType<typeof setTimeout>>();

	readonly listed: O[];
	/** Offers and turned-down ones held in the list. */
	readonly held: number;
	readonly #available: boolean;
	/** The panel lists the offers. */
	readonly listing: boolean;
	/** The panel is folded to its chip. */
	readonly chip: boolean;
	/** Something is in the panel: the list, or the offer being made. */
	readonly dockOpen: boolean;
	/** Offers waiting on you: to answer, or yours to pick a taker for. */
	readonly waitingOn: Set<number>;
	/** The open one: the one you picked while it lasts, else the first waiting on you, else the first. */
	readonly open: O | null;

	constructor(trade: OffersFrom<O>, at: () => OffersAt) {
		this.#trade = trade;
		this.#at = at;
		this.listed = $derived(this.#trade.book.ordered);
		this.held = $derived(this.listed.length + this.#trade.refused.length);
		this.#available = $derived.by(() => {
			const a = this.#at();
			return a.wide && a.trading && !a.busy && this.held > 0;
		});
		this.listing = $derived(this.#available && !this.#at().composing && !this.folded);
		this.chip = $derived(this.#available && !this.#at().composing && this.folded);
		this.dockOpen = $derived(this.#at().composing || this.listing);
		this.waitingOn = $derived.by(() => {
			const b = this.#trade.book;
			return this.#at().trading ? new Set([...b.toMe, ...b.toPick].map((o) => o.id)) : new Set();
		});
		this.open = $derived.by(() => {
			if (!this.#at().trading || this.chosen === -1) return null;
			return (
				this.listed.find((o) => o.id === this.chosen) ??
				this.listed.find((o) => this.waitingOn.has(o.id)) ??
				this.listed[0] ??
				null
			);
		});
		// a new trading round, or making an offer, opens the panel again
		$effect(() => {
			const a = this.#at();
			if (!a.trading || a.composing) this.folded = false;
		});
		$effect(() => () => this.#sayTimers.forEach(clearTimeout));
	}

	/** Open one, or fold it if it is the open one. */
	toggle(o: O) {
		this.chosen = o.id === this.open?.id ? -1 : o.id;
	}
	/** × drops the offer being made (back to the offers, on a wide screen); on the list, folds it. */
	close() {
		if (this.#at().composing) this.#trade.cancel();
		else this.folded = true;
	}
	/**
	 * Brings an offer waiting on you (or one of yours turned down) into view: the panel unfolds with
	 * the first waiting one open, and your side scrolls to it if it sits below the fold.
	 */
	show() {
		this.folded = false;
		this.chosen = null;
		const smooth = this.#at().motion > 0;
		void tick().then(() =>
			document
				.querySelector('.fold.waiting, [data-refused]')
				?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' })
		);
	}
	/** `seat` turned your offer down: "No thanks" on their card for a few seconds. */
	say(seat: number) {
		this.saying = { ...this.saying, [seat]: true };
		clearTimeout(this.#sayTimers.get(seat));
		this.#sayTimers.set(
			seat,
			setTimeout(() => (this.saying = { ...this.saying, [seat]: false }), SAY_MS)
		);
	}
}
