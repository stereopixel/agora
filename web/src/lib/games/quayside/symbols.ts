/**
 * Quayside's symbols (`#lib/design/symbols.ts`): the one drawing of each thing, wherever it shows.
 * A lot you own is your flag, on the board, your mat, an offer or a news pill; a built shop is the
 * gabled shop house; a shop tile in hand is the sealed paper; money is the coin (income too: "+130k / yr"). A shop tile of a trade is its
 * painted tile (`TRADE_SPRITES`); a tile counted, not shown by trade, is the sealed paper.
 */
import { symbolSet } from '#lib/design/symbols.js';
import { ART } from './px.js';

export const QS = symbolSet({
	href: (id: string, seat: number | null) => ART.href(id, seat),
	of: {
		lot: {
			name: ['lot', 'lots'],
			// the painted flag: a pole on a foot, a square banner flying right
			glyph: { d: 'M7 21V3M4 21h7M7 4h12v9H7', viewBox: '0 0 24 24' },
			art: 'flag'
		},
		shop: {
			name: ['shop', 'shops'],
			// the painted shop house: a stepped gable over a door
			glyph: {
				d: 'M5 21V11h1V9h2V7h2V5h4v2h2v2h2v2h1v10zM10 21v-5h4v5',
				viewBox: '0 0 24 24'
			},
			art: 'shop'
		},
		tile: {
			name: ['tile', 'tiles'],
			// the painted folded paper under a round wax seal
			glyph: { d: 'M5 3h12l2 2v16H5zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', viewBox: '0 0 24 24' },
			art: 'tile'
		},
		money: {
			name: ['mark', 'marks'],
			glyph: {
				d: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v8M9.5 10h3.5a1.5 1.5 0 0 1 0 3h-2.5a1.5 1.5 0 0 0 0 3h3.5',
				viewBox: '0 0 24 24'
			}
		}
	}
});

export type QsSymbol = keyof typeof QS.of;
/** The symbols that have a painting. */
type Painted = { [K in QsSymbol]: (typeof QS.of)[K] extends { art: string } ? K : never }[QsSymbol];

/** `key`'s painting in `seat`'s colour: the lot flag, the shop house or the sealed tile paper. */
export const qsPic = (key: Painted, seat: number | null = null): string =>
	ART.href(QS.of[key].art, seat);
