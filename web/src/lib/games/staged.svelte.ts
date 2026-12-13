/**
 * A table's staged moves as state (the operations are in `staged.ts`). One per step a table
 * lets players plan: `new Staged<Shop>()` for a year's building, `new Staged<Spot>(1)` for a
 * tap-then-confirm move.
 */
import { untrack } from 'svelte';
import { add, toggle, undo, type Same } from './staged.js';

export class Staged<T> {
	items = $state<T[]>([]);
	readonly #cap: number | (() => number);
	readonly same: Same<T>;

	/** `cap`: how many steps it takes, or a function for a cap that changes (read when adding). */
	constructor(cap: number | (() => number) = Infinity, same: Same<T> = Object.is) {
		this.#cap = cap;
		this.same = same;
	}

	get cap(): number {
		return typeof this.#cap === 'function' ? this.#cap() : this.#cap;
	}

	get size() {
		return this.items.length;
	}
	get last(): T | undefined {
		return this.items[this.items.length - 1];
	}
	has(x: T) {
		return this.items.some((y) => this.same(x, y));
	}
	add(x: T) {
		this.items = add(this.items, x, this.cap);
	}
	toggle(x: T) {
		this.items = toggle(this.items, x, this.same, this.cap);
	}
	remove(x: T) {
		this.items = this.items.filter((y) => !this.same(x, y));
	}
	undo() {
		this.items = undo(this.items);
	}
	clear() {
		untrack(() => {
			if (this.items.length) this.items = [];
		});
	}
}
