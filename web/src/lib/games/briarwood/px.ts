/**
 * Briarwood's sprites, read through the shared `PxArt` (`games/pixel.ts`), and which animal stands
 * for each faction. Every sprite is painted (the `storybook` art set, the only one,
 * `art/kit/compose_briarwood.py`) and sized in art pixels from its `kit.json` entry.
 */
import type { Faction, Suit } from '#lib/engine/briarwood.js';
import { artRoot, artVersion } from '#lib/skins/art.js';
import { PxArt, type PxSprite } from '../pixel.js';
import kit from '../../../../static/art/briarwood/storybook/kit.json';

/** Each sprite: size in art pixels, and whether each seat has its own. */
const PAINTED: Record<string, PxSprite> = {};
for (const [id, p] of Object.entries(
	kit.pieces as Record<string, { w: number; h: number; seats?: boolean }>
)) {
	PAINTED[id] = { w: p.w / kit.art, h: p.h / kit.art, seats: !!p.seats };
}

/** The painted set, in the art root the table was given. */
class BriarwoodArt extends PxArt {
	override href(id: string, seat: number | null = null) {
		const p = PAINTED[id];
		const root = artRoot('briarwood');
		const suffix = p?.seats && seat !== null ? `.seat-${((seat % 8) + 8) % 8}` : '';
		return `${root}/${id}${suffix}@2x.webp${artVersion(root)}`;
	}
}

export const ART = new BriarwoodArt('', PAINTED);

/** The animal drawn for a faction (its warrior or pawn); its portrait is `head-<animal>`. */
export const ANIMAL: Record<Faction, string> = {
	marquise: 'cat',
	eyrie: 'eagle',
	alliance: 'hedgehog',
	vagabond: 'otter',
	vagabond2: 'otter',
	cult: 'lizard',
	company: 'trader',
	duchy: 'mole',
	corvid: 'crow'
};

/** A faction's portrait sprite id. */
export const portraitOf = (f: Faction) => `head-${ANIMAL[f]}`;
/** A suit's painted badge, and the painting on its cards. */
export const suitPic = (suit: Suit) => ART.href(`suit-${suit}`);
export const cardArt = (suit: Suit) => ART.href(`cardart-${suit}`);
/** A card's corner mark: its item, or the emblem of what it is. */
export const emblemPic = (id: string) => ART.href(id);
