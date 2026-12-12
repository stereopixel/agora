/**
 * Shared SVG→WebP sprite atlas loader and board-unit context. Every table reads its baked
 * high-DPI WebP sprites through one `PxArt`, and draws them with `PixelSprite`, so seat-colour
 * routing and board scaling live here once.
 */
import { getContext, setContext } from 'svelte';

export interface PxSprite {
	/** Logical size in board art units. */
	w: number;
	h: number;
	/** Rendered once per seat colour (`<id>.seat-N.webp`). */
	seats: boolean;
}

/** One game's baked WebP sprites (its `index.json`) and where they are served. */
export class PxArt<S extends PxSprite = PxSprite> {
	constructor(
		/** `/art/<game>/svg` */
		readonly base: string,
		readonly sprites: Readonly<Record<string, S>>
	) {}

	get(id: string): S | undefined {
		return this.sprites[id];
	}

	/** The file for `id`, in `seat`'s colours where it has them. */
	href(id: string, seat: number | null = null): string {
		const s = this.sprites[id];
		return `${this.base}/${id}${s?.seats && seat !== null ? `.seat-${((seat % 8) + 8) % 8}` : ''}.webp`;
	}
}

/** The largest whole scale at which a sprite still fits a `box`-pixel square (at least 1). */
export const fitScale = (s: { w: number; h: number }, box: number) =>
	Math.max(1, Math.floor(box / Math.max(s.w, s.h)));

const BOARD = Symbol('px-board');

/** What sprites drawn on a scaled board need to know (set once by the board, read by its pieces). */
export interface BoardPx {
	/** Board units per logical art unit. */
	unit: number;
}

export function setBoardPx(get: () => BoardPx) {
	setContext(BOARD, get);
}

/** The board's art-unit settings, for a sprite inside it (none outside a board). */
export function boardPx(): (() => BoardPx) | undefined {
	return getContext(BOARD);
}
