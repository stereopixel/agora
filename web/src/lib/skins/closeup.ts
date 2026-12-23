/**
 * A look up close: a few of its own painted pictures laid out as one small scene, so a buyer sees
 * the pieces and not only a whole board from afar. Every game picks what its look is about
 * (`games/<game>/closeups.ts`: Marchwall a town, a crossroads and its followers); `closeUpsOf` in
 * `closeups.ts` finds them. The pictures are the art set's real files, so a repainted set shows
 * itself.
 */
import { artVersion } from './art.js';

/** One picture in a scene, in the scene's units; it keeps its proportions inside the box. */
export interface Pic {
	src: string;
	x: number;
	y: number;
	w: number;
	h: number;
	/** Fills the box exactly (hexes and tiles that must meet). */
	fill?: boolean;
}

export interface CloseUp {
	id: string;
	/** What it shows, on its button: one short word, to fit a phone ("Crossroads"). */
	label: string;
	/** What to look at, in a sentence. */
	says: string;
	/** The part of the scene in view: x, y, width, height, always 8:5. */
	view: readonly [number, number, number, number];
	/** A picture under it all, cropped to fill. */
	back?: string;
	pics: Pic[];
}

/** A game's close-ups from the art set at `root`; `hd` asks for the 2x files. */
export type CloseUps = (root: string, hd: boolean) => CloseUp[];

/** A file of an art set, by its name without the ending. */
export const artFile = (root: string, name: string, hd: boolean) =>
	`${root}/${name}${hd ? '@2x' : ''}.webp${artVersion(root)}`;

/** The view `rows` lays its pictures in. */
export const SHELF: CloseUp['view'] = [0, 0, 160, 100];

/** Pictures side by side in even boxes on the shelf, one row per list. */
export function rows(...lists: string[][]): Pic[] {
	const [, , W, H] = SHELF;
	const [side, gap] = [8, 4];
	const h = (H - 2 * side - gap * (lists.length - 1)) / lists.length;
	return lists.flatMap((srcs, r) => {
		const w = (W - 2 * side - gap * (srcs.length - 1)) / srcs.length;
		return srcs.map((src, i) => ({ src, x: side + i * (w + gap), y: side + r * (h + gap), w, h }));
	});
}
