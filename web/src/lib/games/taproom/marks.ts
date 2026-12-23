/**
 * What the tavern marks, one rule for the whole table (docs/ui-standard.md, tenet 13): only the
 * places the thing in your hand can go, or the one choice the evening asks for. What you can
 * afford is lit in its own row or price tag, never drawn over the tavern. Pure.
 */
import type {
	Action,
	PlayerView,
	PublicView,
	Space,
	SpaceName,
	Tile
} from '#lib/engine/taproom.js';
import { canPlace, fits, loose, ofType, spacesFor } from './plan.js';

export interface Marks {
	/** Tables by index. */
	tables: ReadonlySet<number>;
	/** Tiles that take a die. */
	spaces: ReadonlySet<SpaceName>;
	/** Tiles to improve for free (evening 8). */
	tiles: ReadonlySet<Tile>;
	/** Loose dice, by id. */
	dice: ReadonlySet<number>;
	/** They only show where a die would fit: nothing to tap yet, so they hold still. */
	still: boolean;
}

export interface Hand {
	/** The loose die picked up. */
	die: number | null;
	/** The place tapped first, waiting for a die. */
	aim: Space | null;
	/** The coaster die looked at. */
	pick: number | null;
}

const NONE: Marks = {
	tables: new Set(),
	spaces: new Set(),
	tiles: new Set(),
	dice: new Set(),
	still: false
};

const at = (spaces: Space[], still = false): Marks => ({
	...NONE,
	tables: new Set(spaces.flatMap((s) => (s.type === 'table' ? [s.index] : []))),
	spaces: new Set(spaces.map((s) => s.type).filter((t) => t !== 'table')),
	still
});

export function marksFor(pub: PublicView, me: number, legal: readonly Action[], hand: Hand): Marks {
	const p: PlayerView | undefined = pub.players[me];
	if (!p || !legal.length) return NONE;
	switch (pub.phase) {
		case 'bonus':
			return { ...NONE, tiles: new Set(ofType(legal, 'freeUpgrade').map((a) => a.tile)) };
		case 'draft': {
			const value = hand.pick === null ? undefined : pub.coasters[me]?.[hand.pick];
			return value === undefined ? NONE : at(fits(p, value), true);
		}
		case 'plan':
		case 'serve': {
			// dice can still move while you serve
			if (hand.die !== null) return at(spacesFor(legal, hand.die));
			const aim = hand.aim;
			if (aim) {
				const ready = loose(p).filter((d) => canPlace(legal, d.id, aim));
				return { ...NONE, dice: new Set(ready.map((d) => d.id)) };
			}
			return { ...NONE, tables: new Set(ofType(legal, 'deny').map((a) => a.table)) };
		}
		default:
			return NONE;
	}
}
