/** Notice that a value changed. Create it while a component starts (it owns an `$effect`). */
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
