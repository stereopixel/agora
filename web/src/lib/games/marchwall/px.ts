/**
 * Marchwall's art metrics and picture URLs. Pictures live under the shown skin's art root
 * (`/art/marchwall/<art>/`, `skins/art.ts`): read it with `useArt('marchwall')`.
 * Every URL carries the set's version (`artVersion`), so the browser keeps the files between visits.
 */
import { artVersion } from '#lib/skins/art.js';

/** Logical art units across a tile: its ground is `TILE` square, what stands on it rises above. */
export const TILE = 160;
/** Board units per logical art unit (a cell is 100 units). */
export const UNIT = 100 / TILE;
/** How far a tile's up layer reaches past its west, east and south sides (board units), for the
 * towers on its corners (`UP_LEFT`, `UP_RIGHT`, `UP_BOTTOM` in `art/kit/compose_marchwall.py`);
 * north it reaches half a tile. */
export const UP_OVER = 12;

/** A follower in a seat's colour (`art/kit/followers_marchwall.py`); a herder is it on its side. */
export function followerHref(root: string, seat: number): string {
	return `${root}/followers/follower.seat-${((seat % 8) + 8) % 8}.webp${artVersion(root)}`;
}

/** A tile's painted layer (`art/kit/compose_marchwall.py`): its ground, or what stands on it. */
export const tileHref = (root: string, id: string, up: boolean, hd: boolean) =>
	`${root}/tiles/${id}${up ? '-up' : ''}${hd ? '@2x' : ''}.webp${artVersion(root)}`;

/** The countryside round the board, also the rulebook's picture ground. */
export const landHref = (root: string) => `${root}/countryside.webp${artVersion(root)}`;
