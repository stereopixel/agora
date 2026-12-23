/**
 * Marchwall's symbols (`#lib/design/symbols.ts`): the one drawing of each thing, wherever it
 * shows. A follower is its painted figure; what it can hold has a small sign, the same on the map's
 * spots, in your list and in the rules.
 */
import { symbolSet } from '#lib/design/symbols.js';
import type { FeatureKind } from '#lib/engine/marchwall.js';

const sign = (d: string) => ({ viewBox: '0 0 24 24', d, fill: true });

export const MS = symbolSet({
	of: {
		follower: {
			name: ['follower', 'followers'],
			glyph: sign(
				'M12 3a3.6 3.6 0 0 1 2.2 6.4c3 .8 5.8 2.3 5.8 4.1 0 1.5-2 1.7-3.5 1.7L19 21h-5.5L12 18l-1.5 3H5l2.5-5.8C6 15.2 4 15 4 13.5c0-1.8 2.8-3.3 5.8-4.1A3.6 3.6 0 0 1 12 3z'
			)
		},
		tile: {
			name: ['tile', 'tiles'],
			glyph: sign('M4 4h16v16H4zM6.5 6.5v11h11v-11z')
		},
		town: {
			name: ['town', 'towns'],
			glyph: sign('M5 21V8h2.5V5.5h2.5V8h4V5.5h2.5V8H19v13h-5v-5h-4v5z')
		},
		road: {
			name: ['road', 'roads'],
			glyph: sign('M11 3h2v18h-2zM5 6h11l3 2.75L16 11.5H5zM19 13H8l-3 2.75L8 18.5h11z')
		},
		priory: {
			name: ['priory', 'priories'],
			glyph: sign('M10 3h4v5h5v4h-5v9h-4v-9H5V8h5z')
		},
		field: {
			name: ['field', 'fields'],
			glyph: sign(
				'M11 21v-8.5C8 12 6 9.5 6 6.5c3 0 5 2 5 5V9C9 8.5 7.5 6.5 7.5 4c2.6.3 4.5 2.4 4.5 5 0-2.6 1.9-4.7 4.5-5 0 2.5-1.5 4.5-3.5 5v2.5c0-3 2-5 5-5 0 3-2 5.5-5 6V21z'
			)
		}
	}
});

export const signOf = (kind: FeatureKind) => MS.of[kind].glyph;
