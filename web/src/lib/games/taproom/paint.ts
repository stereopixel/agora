/**
 * Taproom's complete painted storybook art set (`/art/taproom/storybook/`, built by
 * `just art-taproom`). Every tile (base + upgraded), card portrait, card back, piece, token,
 * chip, and seamless texture is served from here.
 */
import type { Kind, Tile } from '#lib/engine/taproom.js';
import { artRoot, artVersion } from '#lib/skins/art.js';
import type { Bonus } from './data.js';

const url = (file: string, root = artRoot('taproom')) => `${root}/${file}${artVersion(root)}`;

export const paint = {
	/** A sprite by name, in a seat's colour where it has one (`symbols.ts`). */
	file: (id: string, seat: number | null = null, root?: string) =>
		url(id === 'monk' && seat !== null ? `monk.seat-${seat % 8}.webp` : `${id}.webp`, root),
	floor: (root?: string) => url('floor.webp', root),
	surround: (root?: string) => url('surround.webp', root),
	monastery: (root?: string) => url('monastery.webp', root),
	tavernBoard: (root?: string) => url('tavern-board.webp', root),
	monasteryBoard: (root?: string) => url('monastery-board.webp', root),
	moon: (root?: string) => url('moon.webp', root),
	mug: (root?: string) => url('mug.webp', root),
	coaster: (root?: string) => url('coaster.webp', root),
	tableEmpty: (root?: string) => url('table-empty.webp', root),
	counterGuest: (root?: string) => url('counter-guest.webp', root),
	monk: (seat: number, root?: string) => url(`monk.seat-${seat % 8}.webp`, root),
	cardBack: (root?: string) => url('card-back.webp', root),
	chip: (kind: 'thaler' | 'beer' | 'vp' | 'denied', root?: string) =>
		url(`chip-${kind}.webp`, root),

	/** Painted equipment tile art (base or upgraded; Bartender has one state). */
	tile: (tile: Tile | 'bartender', upgraded = false, root?: string): string | null => {
		if (tile === 'tables') return null;
		if (tile === 'bartender') return url('tile-bartender.webp', root);
		return url(`tile-${tile}${upgraded ? '-up' : ''}.webp`, root);
	},

	/** Painted card art window for every Tavern card, Regular, Guest, or Noble. */
	card: (
		opts: {
			kind?: Kind;
			type?: 'regular' | 'guest' | 'noble';
			die?: number;
			cost?: number;
			bonus?: Bonus;
		},
		root?: string
	): string => {
		if (opts.kind) return url(`card-${opts.kind}.webp`, root);
		if (opts.type === 'noble') return url('card-noble.webp', root);
		if (opts.type === 'regular') {
			return url(opts.die === 1 ? 'card-regular1.webp' : 'card-regular2.webp', root);
		}
		const b = opts.bonus;
		const key =
			opts.cost === 3
				? 'guest-cheap'
				: b?.type === 'monk'
					? 'guest-monk'
					: b?.type === 'card' && b.kind === 'barback'
						? 'guest-barback'
						: b?.type === 'thalers'
							? 'guest-thaler'
							: b?.type === 'card' && b.kind === 'dishwasher'
								? 'guest-dishwasher'
								: b?.type === 'card' && b.kind === 'server'
									? 'guest-server'
									: b?.type === 'card' && (b.kind === 'table' || b.kind === 'brewer')
										? 'guest-build'
										: b?.type === 'serviceDenied'
											? 'guest-denied'
											: 'guest-wealthy';
		return url(`card-${key}.webp`, root);
	}
};
