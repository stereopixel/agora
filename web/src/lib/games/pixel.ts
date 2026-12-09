/**
 * A game's pixel art (M16, `docs/art-direction.md`): the sprites `just px <game>` built, where they
 * are served and how each is drawn. Every table reads its sprites through one `PxArt`, and draws them
 * with `PixelSprite`, so the art rules (seat files, whole pixels, crisp edges) live here once.
 */
import { getContext, setContext } from 'svelte';

export interface PxSprite {
	/** Native size in art pixels. */
	w: number;
	h: number;
	/** Rendered once per seat colour (`<id>.seat-N.png`, a palette swap of its cloth). */
	seats: boolean;
}

/** One game's built sprites (its `index.json`) and where they are served. */
export class PxArt<S extends PxSprite = PxSprite> {
	constructor(
		/** `/art/<game>/px` */
		readonly base: string,
		readonly sprites: Readonly<Record<string, S>>
	) {}

	get(id: string): S | undefined {
		return this.sprites[id];
	}

	/** The file for `id`, in `seat`'s colours where it has them. */
	href(id: string, seat: number | null = null): string {
		const s = this.sprites[id];
		return `${this.base}/${id}${s?.seats && seat !== null ? `.seat-${seat % 8}` : ''}.png`;
	}
}

/** The largest whole scale at which a sprite still fits a `box`-pixel square (at least 1). */
export const fitScale = (s: { w: number; h: number }, box: number) =>
	Math.max(1, Math.floor(box / Math.max(s.w, s.h)));

/**
 * Whether art drawn at `screenPx` screen pixels per art pixel should be crisp (nearest-neighbour).
 * Below one screen pixel per art pixel nearest-neighbour drops whole pixels, so it is smoothed.
 */
export const crispAt = (screenPx: number) => screenPx >= 0.95;

const BOARD = Symbol('px-board');

/** What sprites drawn on a scaled board need to know (set once by the board, read by its pieces). */
export interface BoardPx {
	/** Board units per art pixel. */
	unit: number;
	/** Draw nearest-neighbour (`crispAt` the board's zoom). */
	crisp: boolean;
}

export function setBoardPx(get: () => BoardPx) {
	setContext(BOARD, get);
}

/** The board's pixel settings, for a sprite inside it (none outside a board). */
export function boardPx(): (() => BoardPx) | undefined {
	return getContext(BOARD);
}
