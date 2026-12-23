/**
 * What the map marks with the moving dashes, one rule (docs/ui-standard.md): before your tile is
 * down, every space it fits; once it is, the free spots on it, until you pick one. The other
 * spaces stay open to a tap but hold still, so only the next thing to do moves. Pure.
 */
import { pieceKey } from '#lib/engine/marchwall.js';
import type { Choice } from './table.logic.js';

export interface Marks {
	/** Spaces march, or only show where else it could go. */
	spaces: 'march' | 'still' | 'none';
	/** Spots marching, by `pieceKey`. */
	spots: ReadonlySet<string>;
}

export function marksFor(o: {
	myMove: boolean;
	drafted: boolean;
	choices: readonly Choice[];
	chosen: boolean;
}): Marks {
	if (!o.myMove) return { spaces: 'none', spots: new Set() };
	if (!o.drafted) return { spaces: 'march', spots: new Set() };
	return {
		spaces: 'still',
		spots: new Set(o.chosen ? [] : o.choices.filter((c) => c.open).map((c) => pieceKey(c.piece)))
	};
}
