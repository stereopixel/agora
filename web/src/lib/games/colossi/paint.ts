/**
 * Colossi's painted art set (`/art/colossi/<set>/`, built by `just art-colossi`): every building,
 * the seven monuments by day and by night with the sketch of what isn't raised yet, the goods and
 * marks, and the backs of the three decks.
 */
import { artRoot, artVersion } from '#lib/skins/art.js';
import { RULES, slug } from './data.js';
import type { CoSymbol } from './symbols.js';

const url = (file: string, root = artRoot('colossi')) => `${root}/${file}${artVersion(root)}`;
const SIDES = ['day', 'night'] as const;

export const paint = {
	building: (id: number, root?: string) => url(`card-${slug(RULES.buildings[id].name)}.webp`, root),
	monument: (m: number, side: number | null, root?: string) =>
		url(`monument-${RULES.monuments[m].id}-${SIDES[side ?? 0]}.webp`, root),
	/** The same, drawn but not raised. */
	sketch: (m: number, root?: string) => url(`monument-${RULES.monuments[m].id}-sketch.webp`, root),
	mark: (id: CoSymbol, root?: string) => url(`mark-${id}.webp`, root),
	back: (age: number, root?: string) => url(`back-${age}.webp`, root),
	ground: (dark: boolean, root?: string) => url(`ground-${dark ? 'dark' : 'light'}.webp`, root)
};
