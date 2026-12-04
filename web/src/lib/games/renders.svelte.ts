/**
 * A game's Blender renders (`art/README.md`), loaded once its table module loads. A board asks
 * `get(id)` and draws the render only once its image has arrived: until then, and if it never
 * does, the board keeps drawing its own SVG glyph, so geometry, targets and labels never change.
 */
import type { Render } from './Sprite.svelte';

export class Renders {
	#ready = $state<Record<string, boolean>>({});
	readonly base: string;
	readonly index: Record<string, Render>;

	/** `base` is the renders' folder (`/art/emberholm`), `index` the game's `renders.json`. */
	constructor(base: string, index: Record<string, Render>) {
		this.base = base;
		this.index = index;
		// prerendering has no Image: the pages ship with the glyphs and switch once loaded
		if (typeof Image === 'undefined') return;
		for (const id of Object.keys(index)) {
			const img = new Image();
			img.onload = () => (this.#ready[id] = true);
			img.src = `${this.src(id)}@${Math.max(...index[id].sizes)}.webp`;
		}
	}

	/** The path `Sprite` takes: the folder and id, without size or extension. */
	src(id: string): string {
		return `${this.base}/${id}`;
	}

	/** The render for `id` once its image has loaded, else null (draw the glyph). */
	get(id: string): Render | null {
		return this.#ready[id] ? this.index[id] : null;
	}
}
