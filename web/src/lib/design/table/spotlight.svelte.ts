/**
 * What a choice in the making touches, lit where each thing lives (docs/ui-standard.md, "Spotlight").
 *
 * A trade being composed, an offer being looked at: each piece in it (a lot on the board, a tile
 * in a hand, money on a purse) is ringed where it already is, so nothing has to be shown twice
 * and no form has to cover the board to say what moves. What leaves you (`give`) rings in your
 * seat's colour; what comes to you (`take`) in the other player's.
 *
 * One per table, provided by `setSpotlight` and read by the board, mats and hand with
 * `useSpotlight`. `show` is the standing choice (the draft); `hover` lays a passing one over it
 * (an offer card under the pointer or focus) until it is cleared. Lit things wear `spot-lit` and
 * `spot-tag` (app.css): a ring that breathes, still under reduced motion; while anything is lit the
 * rest of a place that holds lit things wears `spot-dim`.
 */
import { getContext, setContext } from 'svelte';

export type Role = 'give' | 'take';

export interface Lit {
	/** What sort of thing: the game's own words ('lot', 'tile', 'money'). */
	kind: string;
	id: number | string;
	role: Role;
	/** Whose colour rings it. */
	seat: number;
	/** How much, for a thing counted rather than named (money). */
	n?: number;
}

export class Spotlight {
	#base = $state<Lit[]>([]);
	#over = $state<Lit[] | null>(null);
	/** What is lit now: a hovered choice over the standing one. */
	readonly items = $derived(this.#over ?? this.#base);
	readonly #index = $derived(new Map(this.items.map((l) => [`${l.kind}:${l.id}`, l])));

	/** The standing choice (a draft); [] for none. */
	show(items: Lit[]) {
		this.#base = items;
	}
	/** A passing choice over the standing one; null gives the standing one back. */
	hover(items: Lit[] | null) {
		this.#over = items;
	}
	clear() {
		this.#base = [];
		this.#over = null;
	}
	/** Whether anything is lit: the rest of a lit place steps back (`spot-dim`). */
	get active() {
		return this.items.length > 0;
	}
	/** Whether a hovered choice is showing. */
	get hovering() {
		return this.#over !== null;
	}
	/** The light on one thing, if any. */
	of(kind: string, id: number | string): Lit | undefined {
		return this.#index.get(`${kind}:${id}`);
	}
	/** Every lit thing of one kind. */
	all(kind: string): Lit[] {
		return this.items.filter((l) => l.kind === kind);
	}
}

const KEY = Symbol('spotlight');

/** Gives the table's components its spotlight (call during the table's init). */
export function setSpotlight(s: Spotlight): Spotlight {
	return setContext(KEY, s);
}

/** The table's spotlight, or none outside a table that set one. */
export function useSpotlight(): Spotlight | undefined {
	return getContext<Spotlight | undefined>(KEY);
}
