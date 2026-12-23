/**
 * Briarwood's symbols (`#lib/design/symbols.ts`): the one drawing of each thing, on the woods, the
 * cards, the action buttons, the rules and in motion. Painted where the art set has it.
 */
import { pic, symbolSet } from '#lib/design/symbols.js';
import type { Faction, Item } from '#lib/engine/briarwood.js';
import { ANIMAL, ART } from './px.js';

const glyph = (d: string) => ({ viewBox: '0 0 24 24', d });

export const BW = symbolSet({
	href: (id: string, seat: number | null) => ART.href(id, seat),
	of: {
		warrior: {
			name: ['warrior', 'warriors'],
			glyph: glyph('M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 21c0-5 2.5-9 6-9s6 4 6 9z')
		},
		timber: {
			name: ['timber', 'timber'],
			glyph: glyph('M3 9h15a3 3 0 0 1 0 6H3a3 3 0 0 1 0-6zM18 9a3 3 0 0 0 0 6'),
			art: 'timber'
		},
		mill: {
			name: ['mill', 'mills'],
			glyph: glyph('M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'),
			art: 'sawmill'
		},
		workshop: {
			name: ['workshop', 'workshops'],
			glyph: glyph('M4 20l9-9M11 5l4-2 6 6-2 4-3-1-5 5-4-4 5-5z'),
			art: 'workshop'
		},
		lodge: {
			name: ['lodge', 'lodges'],
			glyph: glyph('M3 12l9-8 9 8M6 10v10h12V10M10 20v-5h4v5'),
			art: 'lodge'
		},
		eyrie: {
			name: ['eyrie', 'eyries'],
			glyph: glyph('M5 20c2-6 6-9 11-9l4-5-6 2c-6 0-9 5-9 12zM16 11l-2 9'),
			art: 'roost'
		},
		coin: {
			name: ['fund', 'funds'],
			glyph: glyph('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9 10h5a2 2 0 0 1 0 4H9'),
			art: 'item-coins'
		},
		card: {
			name: ['card', 'cards'],
			glyph: glyph('M6 3h9l4 4v14H6zM15 3v4h4M9 13h7M12 10v7'),
			art: 'card-bird'
		},
		supporter: { name: ['supporter', 'supporters'], glyph: glyph('M5 7h10v14H5zM9 7V3h10v14h-4') },
		garden: {
			name: ['garden', 'gardens'],
			glyph: glyph(
				'M12 21V11M12 11c-5 0-7-3-7-7 5 0 7 3 7 7zM12 14c5 0 7-3 7-7-5 0-7 3-7 7zM6 21h12'
			),
			art: 'garden'
		},
		trade: {
			name: ['trade post', 'trade posts'],
			glyph: glyph('M3 17l4-6 4 4 4-8 6 10zM3 21h18'),
			art: 'trade'
		},
		citadel: {
			name: ['citadel', 'citadels'],
			glyph: glyph('M4 21V8l3 2 2-4 3 3 3-3 2 4 3-2v13zM10 21v-5h4v5'),
			art: 'citadel'
		},
		market: {
			name: ['market', 'markets'],
			glyph: glyph(
				'M3 9l2-5h14l2 5zM3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v9h14v-9M10 21v-5h4v5'
			),
			art: 'market'
		},
		tunnel: {
			name: ['tunnel', 'tunnels'],
			glyph: glyph('M3 20c0-9 4-14 9-14s9 5 9 14M8 20c0-5 1.5-8 4-8s4 3 4 8M2 20h20'),
			art: 'tunnel'
		},
		plot: {
			name: ['plot', 'plots'],
			glyph: glyph('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 9c0-2 6-2 6 0 0 2-3 2-3 4M12 16.5v.5'),
			art: 'plot'
		},
		den: {
			name: ['den', 'dens'],
			glyph: glyph('M3 19c0-6 4-11 9-11s9 5 9 11zM9 19c0-2 1.5-4 3-4s3 2 3 4'),
			art: 'den'
		},
		unrest: {
			name: ['unrest', 'unrest'],
			glyph: glyph('M12 3c1 4 6 5 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 2 3 2 3s2-3 2-8z'),
			art: 'unrest'
		},
		item: {
			name: ['item', 'items'],
			glyph: glyph('M9 3h6l-2 5h-2zM11 8c-5 3-7 6-7 9s3 4 8 4 8-1 8-4-2-6-7-9'),
			art: 'item-bag'
		},
		boots: {
			name: ['boots', 'boots'],
			glyph: glyph('M8 3h7v10l5 3v4H5v-5l3-2z'),
			art: 'item-boots'
		},
		sword: {
			name: ['sword', 'swords'],
			glyph: glyph('M20 4l-2 6-8 8-4-4 8-8zM8 16l-4 4'),
			art: 'item-sword'
		},
		captain: {
			name: ['captain', 'captains'],
			glyph: glyph('M12 3l2.5 5.5 6 .7-4.5 4 1.2 6-5.2-3-5.2 3 1.2-6-4.5-4 6-.7z')
		},
		torch: {
			name: ['torch', 'torches'],
			glyph: glyph('M12 2c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 2-3 4-7zM10 14h4l-1 8h-2z'),
			art: 'item-torch'
		},
		hammer: {
			name: ['hammer', 'hammers'],
			glyph: glyph('M5 4h11l3 4h-6v3H5zM8 11h3v11H8z'),
			art: 'item-hammer'
		},
		kettle: {
			name: ['kettle', 'kettles'],
			glyph: glyph('M5 10h12v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM17 12h2l2-3M8 10a3 4 0 0 1 6 0'),
			art: 'item-kettle'
		},
		crossbow: {
			name: ['crossbow', 'crossbows'],
			glyph: glyph('M4 12c4-7 12-7 16 0M4 12h16M12 4v18'),
			art: 'item-crossbow'
		},
		bird: {
			name: ['Bird card', 'Bird cards'],
			glyph: glyph('M4 14c5 0 7-7 12-7l4 2-3 2c0 5-4 8-9 8M15 9h.1'),
			art: 'suit-bird'
		},
		dam: {
			name: ['dam', 'dams'],
			glyph: glyph('M3 8q3-3 6 0t6 0 6 0M3 13q3-3 6 0t6 0 6 0M3 18q3-3 6 0t6 0 6 0'),
			art: 'dam'
		},
		point: {
			name: ['point', 'points'],
			glyph: glyph('M12 3l2.7 6 6.3.7-4.7 4.3 1.3 6.5L12 17.2 6.4 20.5l1.3-6.5L3 9.7 9.3 9z')
		}
	}
});

export type BwSymbol = keyof typeof BW.of;

/** `key`'s painting in `seat`'s colour, or undefined when it has none. */
export const bwPic = (key: BwSymbol, seat: number | null = null) => pic(BW, key, seat);
/** A faction's warrior (or pawn), in its seat's colour. */
export const warriorPic = (f: Faction, seat: number) => ART.href(ANIMAL[f], seat);
/** An item's symbol: coins and the bag stand for funds and items at large. */
export const itemSymbol = (item: Item): BwSymbol =>
	item === 'coins' ? 'coin' : item === 'bag' ? 'item' : item;
/** The drawing of `key`, for stats. */
export const glyphOf = (key: BwSymbol) => BW.of[key].glyph;
