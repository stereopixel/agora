/** Hedgerow's painted art set (`/art/hedgerow/<set>/`, built by `just art-hedgerow`). */
import type { Food, Habitat, Nest } from '#lib/engine/hedgerow.js';
import { artRoot, artVersion } from '#lib/skins/art.js';
import { bird, slug, study } from './data.js';

const url = (file: string, root = artRoot('hedgerow')) =>
	`${root}/${file}.webp${artVersion(root)}`;

export const paint = {
	bird: (id: number, root?: string) => url(`bird-${slug(bird(id).name)}`, root),
	study: (id: number, root?: string) => url(`study-${slug(study(id).name)}`, root),
	reserve: (h: Habitat, root?: string) => url(`reserve-${h}`, root),
	/** A food or the egg. */
	token: (t: Food | 'egg', root?: string) => url(t, root),
	nest: (n: Exclude<Nest, 'none'>, root?: string) => url(`nest-${n}`, root),
	feeder: (root?: string) => url('feeder', root),
	back: (of: 'bird' | 'study' | 'plan', root?: string) => url(`back-${of}`, root),
	twitcher: (root?: string) => url('twitcher', root),
	ground: (root?: string) => url('ground', root)
};
