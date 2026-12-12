/**
 * Briarwood's composable SVG art (baked to high-DPI WebP sprites under `art/briarwood/svg/`),
 * read through the shared `PxArt` (`games/pixel.ts`), and which animal stands for each faction.
 */
import type { Faction } from '#lib/engine/briarwood.js';
import { PxArt, type PxSprite } from '../pixel.js';
import index from '../../../../static/art/briarwood/svg/index.json';

export const PX = '/art/briarwood/svg';
export const SPRITES = index as Record<string, PxSprite>;
export const ART = new PxArt(PX, SPRITES);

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
