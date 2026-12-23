/**
 * Taproom's symbols (`#lib/design/symbols.ts`): the one drawing of each thing, wherever it shows.
 * Money is the painted Thaler, beer the painted mug chip, points the shield; the table shows each
 * beside its number, never the number alone.
 */
import { symbolSet } from '#lib/design/symbols.js';
import { paint } from './paint.js';

export const TS = symbolSet({
	href: (id: string, seat: number | null) => paint.file(id, seat),
	of: {
		thaler: {
			name: ['Thaler', 'Thalers'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9 10c0-1 1.3-1.7 3-1.7s3 .7 3 1.7-1.3 1.5-3 1.8-3 .8-3 1.8 1.3 1.7 3 1.7 3-.7 3-1.7'
			},
			art: 'chip-thaler'
		},
		beer: {
			name: ['Beer', 'Beer'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M6 7h9v13H6zM15 10h3a2 2 0 0 1 0 6h-3M6 7a3 3 0 0 1 4-2 3 3 0 0 1 5 2'
			},
			art: 'chip-beer'
		},
		point: {
			name: ['point', 'points'],
			glyph: { viewBox: '0 0 24 24', d: 'M5 4h14v8c0 5-3 7-7 9-4-2-7-4-7-9z' },
			art: 'chip-vp'
		},
		counter: {
			name: ['Counter Guest', 'Counter Guests'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20c0-4 3-7 7-7s7 3 7 7'
			},
			art: 'counter-guest'
		},
		monk: {
			name: ['Monastery space', 'Monastery spaces'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M12 3c3 0 5 3 5 7 0 5 1 8 2 11H5c1-3 2-6 2-11 0-4 2-7 5-7z'
			},
			art: 'monk'
		},
		card: {
			name: ['card', 'cards'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z'
			},
			art: 'card-back'
		},
		denied: {
			name: ['guest sent away', 'guests sent away'],
			glyph: { viewBox: '0 0 24 24', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM6 6l12 12' },
			art: 'chip-denied'
		}
	}
});
