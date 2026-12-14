/**
 * Marchwall's art metrics and follower sprite URLs (`/art/marchwall/followers/`).
 */

/** Logical art units across a tile: its ground is `TILE` square, what stands on it rises above. */
export const TILE = 160;
/** Board units per logical art unit (a cell is 100 units). */
export const UNIT = 100 / TILE;

/** A follower in a seat's colour (`art/kit/followers_marchwall.py`); a herder is it on its side. */
export function followerHref(seat: number): string {
	return `/art/marchwall/followers/follower.seat-${((seat % 8) + 8) % 8}.webp`;
}
