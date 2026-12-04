/**
 * Small helpers for what every table does by hand: notice that a value changed, show something
 * for a moment, then let it go. Create them while a component starts (they own an `$effect`).
 */
import { untrack } from 'svelte';

/**
 * Calls `onChange(prev, next)` whenever `read()` gives a different value; the first read only
 * sets where "changed" starts (a reload doesn't replay the game). `read` may return a new array
 * each time: compare by the contents you care about in `onChange`.
 */
export function watchChange<T>(read: () => T, onChange: (prev: T, next: T) => void) {
	let prev: T | undefined;
	let first = true;
	$effect(() => {
		const next = read();
		untrack(() => {
			if (!first) onChange(prev as T, next);
			first = false;
			prev = next;
		});
	});
}

/** A value that is there for a while, then gone (a lingering trick, a pulse). */
export class Transient<T> {
	value = $state<T | null>(null) as T | null;
	#timer: ReturnType<typeof setTimeout> | undefined;

	constructor() {
		$effect(() => () => clearTimeout(this.#timer));
	}

	/** Shows `v` for `ms`, replacing whatever was there. */
	show(v: T, ms: number) {
		clearTimeout(this.#timer);
		this.value = v;
		this.#timer = setTimeout(() => (this.value = null), ms);
	}

	clear() {
		clearTimeout(this.#timer);
		this.value = null;
	}
}

/** Values by key (a seat), each there for a while: a pill per seat. */
export class Pulses<T> {
	items = $state<Record<number, T>>({});
	#timers = new Map<number, ReturnType<typeof setTimeout>>();

	constructor() {
		$effect(() => () => {
			for (const t of this.#timers.values()) clearTimeout(t);
		});
	}

	get(key: number): T | null {
		return this.items[key] ?? null;
	}

	show(key: number, v: T, ms: number) {
		clearTimeout(this.#timers.get(key));
		this.items = { ...this.items, [key]: v };
		this.#timers.set(
			key,
			setTimeout(() => {
				const { [key]: _, ...rest } = this.items;
				this.items = rest;
			}, ms)
		);
	}
}
