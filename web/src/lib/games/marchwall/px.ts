/**
 * Marchwall's baked SVG→WebP art metrics and sprite URL helpers (`/art/marchwall/svg/`).
 */

/** Logical art units across a tile: its ground is `TILE` square, what stands on it rises above. */
export const TILE = 160;
/** Board units per logical art unit (a cell is 100 units). */
export const UNIT = 100 / TILE;

/** Baked WebP follower or lying herder sprite for a seat colour. */
export function followerHref(seat: number, lying = false): string {
	return `/art/marchwall/svg/followers/${lying ? 'herder' : 'follower'}.seat-${((seat % 8) + 8) % 8}.webp`;
}
