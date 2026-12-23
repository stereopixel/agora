/**
 * Mainline's symbols (`#lib/design/symbols.ts`): the one drawing of each thing, and the shape every
 * card colour also wears, so a colour is never told by hue alone.
 */
import { symbolSet } from '#lib/design/symbols.js';
import type { Card } from '#lib/engine/mainline.js';

export const MS = symbolSet({
	of: {
		train: {
			name: ['train', 'trains'],
			glyph: {
				viewBox: '0 0 24 24',
				fill: true,
				d: 'M3 8h18a1.5 1.5 0 0 1 1.5 1.5v6A1.5 1.5 0 0 1 21 17H3a1.5 1.5 0 0 1-1.5-1.500v-6A1.5 1.5 0 0 1 3 8zM5 10.500v3h3.500v-3zM10.25 10.500v3h3.500v-3zM15.5 10.500v3H19v-3z'
			}
		},
		station: {
			name: ['station', 'stations'],
			glyph: { viewBox: '0 0 24 24', fill: true, d: 'M4 20V10l8-7 8 7v10h-6v-6h-4v6z' }
		},
		card: {
			name: ['train card', 'train cards'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M8 4h11a1.5 1.5 0 0 1 1.5 1.500V15A1.5 1.5 0 0 1 19 16.500M5 8h9.500A1.5 1.5 0 0 1 16 9.500v9a1.5 1.5 0 0 1-1.5 1.500H5a1.5 1.5 0 0 1-1.5-1.500v-9A1.5 1.5 0 0 1 5 8z'
			}
		},
		ticket: {
			name: ['ticket', 'tickets'],
			glyph: {
				viewBox: '0 0 24 24',
				d: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM15 7v10'
			}
		},
		express: {
			name: ['longest line', 'longest lines'],
			glyph: { viewBox: '0 0 24 24', d: 'M3 18c4 0 4-6 8-6s4-6 10-6M17 3l4 3-4 3' }
		}
	}
});

/** The shape a colour wears, about 10 units across its middle. */
export const SHAPES: Record<NonNullable<Card> | 'locomotive', string> = {
	purple: 'M0-5 5 0 0 5-5 0Z',
	blue: 'M-4.4 0a4.4 4.4 0 1 0 8.8 0a4.4 4.4 0 1 0-8.8 0Z',
	orange: 'M0-4.8 5 4H-5Z',
	white: 'M0-5.4 1.5-1.8 5.3-1.6 2.4 1 3.3 4.8 0 2.7-3.3 4.8-2.4 1-5.3-1.6-1.5-1.800Z',
	green: 'M-4-4H4V4H-4Z',
	yellow: 'M-2.6-4.600H2.600L5.2 0 2.6 4.600H-2.600L-5.2 0Z',
	black: 'M-1.7-5H1.700V-1.700H5V1.700H1.700V5H-1.700V1.700H-5V-1.700H-1.700Z',
	red: 'M0 4.800C-7 0-4.6-4.8-1.9-4.4-.7-4.2 0-3 0-3S.7-4.2 1.9-4.400C4.6-4.8 7 0 0 4.800Z',
	locomotive: 'M-5.5-1H1V-4H5V4H-5.500ZM-4.2-1V-3.600H-2.200V-1Z'
};
export const shapeOf = (c: Card) => SHAPES[c ?? 'locomotive'];
/** A colour's tokens (`app.css`): its fill, and the ink that reads on it. */
export const hue = (c: Card | 'grey', kind: 'fill' | 'ink' = 'fill') =>
	`var(--ml-${c ?? 'locomotive'}${kind === 'ink' ? '-ink' : ''})`;
