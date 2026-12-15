/**
 * Pictures decoded ahead of use. Swapping an SVG `<image>` (or `<img>`) to a bigger file paints
 * nothing until the new one is fetched and decoded, and decodes it during a frame. `want` starts
 * that work off the frame; `decoded` turns true once it is done, so a board keeps showing the
 * smaller picture until then and swaps in one step.
 */
import { SvelteSet } from 'svelte/reactivity';

const ready = new SvelteSet<string>();
const started = new Set<string>();

/** Starts fetching and decoding `url`, once. */
export function want(url: string) {
	if (started.has(url) || typeof Image === 'undefined') return;
	started.add(url);
	const img = new Image();
	img.src = url;
	img.decode().then(
		() => ready.add(url),
		() => started.delete(url)
	);
}

/** Whether `url` is decoded and can be swapped in without a blank frame. */
export const decoded = (url: string) => ready.has(url);
