/**
 * Driftwake's painted storybook art set (`/art/driftwake/storybook/`, built by
 * `just art-driftwake`). Every card window, crew portrait, contract banner, maker badge,
 * seat-tinted starship pawn, token, ship bay schematic and seamless texture is served from here.
 */
import type { ContractKind, Kind, Maker } from '#lib/engine/driftwake.js';
import { artRoot, artVersion } from '#lib/skins/art.js';
import { crewOf, kindOf } from './data.js';

const url = (file: string, root = artRoot('driftwake')) => `${root}/${file}${artVersion(root)}`;

export const paint = {
	/** A symbol's painting, by its id in `symbols.ts`. */
	token: (id: string, root?: string) => url(`${id}@2x.webp`, root),
	surround: (root?: string) => url('surround.webp', root),
	/** The rules pages' picture ground. */
	deck: (root?: string) => url('deck.webp', root),
	cardBack: (root?: string) => url('card-back@2x.webp', root),
	action: (kind: Kind, root?: string) => url(`card-${kind}@2x.webp`, root),
	crew: (id: number, root?: string) => url(`crew-${id}@2x.webp`, root),
	contract: (kind: ContractKind, root?: string) => url(`contract-${kind}@2x.webp`, root),
	maker: (maker: Maker, root?: string) => url(`maker-${maker}@2x.webp`, root),
	shipPawn: (seat: number, root?: string) => url(`ship-pawn.seat-${seat % 8}@2x.webp`, root),
	leader: (root?: string) => url('badge-leader@2x.webp', root),
	prestige: (root?: string) => url('tok-prestige@2x.webp', root),
	objective: (root?: string) => url('tok-objective@2x.webp', root),
	credits: (root?: string) => url('tok-credits@2x.webp', root),
	bonus: (root?: string) => url('tok-bonus@2x.webp', root),

	/** Painted 2:3 card art for any action or crew face id, or the card back when null. */
	face: (face: number | null, root?: string): string => {
		if (face === null) return url('card-back@2x.webp', root);
		const k = kindOf(face);
		if (k) return url(`card-${k}@2x.webp`, root);
		const c = crewOf(face);
		if (c) return url(`crew-${c.id}@2x.webp`, root);
		return url('card-back@2x.webp', root);
	}
};
