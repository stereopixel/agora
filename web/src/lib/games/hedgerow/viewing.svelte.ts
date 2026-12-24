/**
 * Whose reserve is on the board. The story comes first: it plays where it happens. Then the one you
 * opened; then, while another player takes a turn, theirs until that turn is over, so the board
 * doesn't jump back and forth between the parts of one turn; else yours. Call once while the table
 * initialises.
 */
import { untrack } from 'svelte';
import type { PublicView } from '#lib/engine/hedgerow.js';
import { turnNow } from './turn.js';

/** How long the last player's board stays once their turn is over, before yours comes back. */
const LINGER = 900;

export interface ViewingOptions {
	pub: () => PublicView | null;
	me: () => number;
	/** It is on you to do something: on your own reserve. */
	mine: () => boolean;
	/** The seat the story is at. */
	told: () => number | null;
	telling: () => boolean;
}

export class Viewing {
	readonly #o: ViewingOptions;
	/** Opened by you (your own too, while following another's turn). */
	opened = $state<number | null>(null);
	#follow = $state<number | null>(null);

	constructor(o: ViewingOptions) {
		this.#o = o;
		$effect(() => {
			const acting = turnNow(o.pub())?.seat ?? null;
			if (acting !== null) this.#follow = acting === o.me() ? null : acting;
			else if (!o.telling()) {
				const t = setTimeout(() => (this.#follow = null), LINGER);
				return () => clearTimeout(t);
			}
		});
		// choosing to stay on yours holds for one turn
		$effect(() => {
			void o.pub()?.current;
			untrack(() => {
				if (this.opened === o.me()) this.opened = null;
			});
		});
	}

	readonly seen = $derived.by(
		() => this.#o.told() ?? this.opened ?? (this.#o.mine() ? null : this.#follow) ?? this.#o.me()
	);
	/** You opened another player's board. */
	readonly looking = $derived.by(() => this.opened !== null && this.opened !== this.#o.me());

	/** A player's card was tapped: their board, or back to yours. */
	show = (seat: number) => {
		if (seat === this.#o.me() || this.seen === seat) this.back();
		else this.opened = seat;
	};
	back = () => {
		const me = this.#o.me();
		this.opened = this.#follow !== null && !this.#o.mine() ? me : null;
	};
}
