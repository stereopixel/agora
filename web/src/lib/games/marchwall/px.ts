/**
 * Marchwall's pixel art (M16, `art/marchwall/px/`, built by `just px marchwall`), read through the
 * shared `PxArt` (`games/pixel.ts`): every layout in every turn, the follower, the herder and the
 * countryside round the board.
 */
import { PxArt, type PxSprite } from '../pixel.js';
import index from '../../../../static/art/marchwall/px/index.json';

export const ART = new PxArt('/art/marchwall/px', index as Record<string, PxSprite>);

/** Art pixels across a tile: its ground is `TILE` square, what stands on it rises above. */
export const TILE = 160;
/** Board units per art pixel (a cell is 100 units). */
export const UNIT = 100 / TILE;
