/**
 * Emberholm's symbols (`#lib/design/symbols.ts`): the one drawing of each thing, wherever it
 * shows. `EH` names the pieces and cards; the goods', tracks' and development cards' glyphs are
 * below, for the updates you keep and the counts on a card. All original to this game: line
 * glyphs on a 24-unit grid. The paintings come from the art set (`paint.ts`).
 */
import { symbolSet } from '#lib/design/symbols.js';
import type { Glyph } from '#lib/design/table/mat.js';

/** Resource glyphs (stroked), by resource index: lumber, brick, wool, grain, ore. */
export const RESOURCE_ICONS = [
	// lumber: three logs, seen end-on, stacked
	'M3.5 17a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0zM13.5 17a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0zM8.5 9.5a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0zM5.8 17a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0zM15.8 17a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0zM10.8 9.5a1.2 1.2 0 1 0 2.4 0 1.2 1.2 0 1 0-2.4 0z',
	// brick: a stack of moulded bricks
	'M3.5 9.5h8v4.5h-8zM12.5 9.5h8v4.5h-8zM8 14h8v4.5H8zM8 5h8v4.5H8z',
	// wool: a ball of yarn with a loose thread
	'M4 11.5a7.5 7.5 0 1 0 15 0 7.5 7.5 0 1 0-15 0zM5.3 8.2c4 1.4 9 1.4 12.4 0M4.3 12.5c4.5 2 9.5 2 14.4 0M7 17.2c3.2-1.2 6.6-1.2 9.6 0M17 17.5c1.8 1 3 2.4 2.6 4.2',
	// grain: an ear of wheat
	'M12 21.5V7M12 2c-1.4 1.4-1.4 3.2 0 4.8 1.4-1.6 1.4-3.4 0-4.8zM12 10c-3 0-4.5-2-4.5-4.5 3 0 4.5 2 4.5 4.5zM12 10c3 0 4.5-2 4.5-4.5-3 0-4.5 2-4.5 4.5zM12 15.5c-3 0-4.5-2-4.5-4.5 3 0 4.5 2 4.5 4.5zM12 15.5c3 0 4.5-2 4.5-4.5-3 0-4.5 2-4.5 4.5z',
	// ore: a rough rock with a glint
	'M3.5 20 6.5 10l4-2.5 3 3 3.5-1.5 3.5 11zM6.5 10l3.5 4-1 6M13.5 10.5 11.5 15l3.5 5M17 9l-2 4.5M18.5 2.5v3.5M16.7 4.2h3.6',
	// Ashfleet's commodities (A1.2). paper: a rolled sheet
	'M7 4.5h10.5a2 2 0 0 1 0 4H17v10a2 2 0 0 1-2 2H5.5a2 2 0 0 1 0-4H6v-10a2 2 0 0 1 1-2zM6 16.5h9M9 9h5M9 12.5h5',
	// cloth: a bolt of cloth, unrolled
	'M5 5.5h11a3 3 0 0 1 0 6H5zM5 5.5a3 3 0 0 0 0 6M8 11.5v8l2.5-1.8 2.5 1.8v-8',
	// coin: a stamped coin
	'M3.5 12a8.5 8.5 0 1 0 17 0 8.5 8.5 0 1 0-17 0zM7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0zM12 9v6M9.8 11h4.4'
];

/** Ashfleet's progress-track glyphs (stroked): Trade, Politics, Science. */
export const TRACK_ICONS: Record<string, string> = {
	// trade: a balance
	trade: 'M12 4v16M7 20h10M5 7h14M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z',
	// politics: a hall with columns
	politics: 'M3.5 9 12 4l8.5 5zM5.5 9v8M9.8 9v8M14.2 9v8M18.5 9v8M3.5 20h17M4.5 17.5h15',
	// science: an open book
	science:
		'M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5c-3.5-.5-6.5 0-8.5 1.5zM12 6.5v13'
};

/** The fleet's ship (stroked). */
const SHIP = 'M3 15.5h18l-2.5 4.5h-13zM12 3v12.5M12 4l6 9.5h-6M12 6.5 7 13.5h5';

/** Development card glyphs (stroked). */
export const DEV_ICONS: Record<string, string> = {
	knight: 'M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6zM12 7.5v8M9 11.5h6',
	trailblazers: 'M5 21c2-5 3-9 7-12s5-5 5-6M7 14.5l2 1.5M9.5 10.5l2 1.5M13 7l1.7 1.6',
	harvest:
		'M4 11h16l-1.6 8.2a1.5 1.5 0 0 1-1.5 1.3H7.1a1.5 1.5 0 0 1-1.5-1.3zM8 11c0-3 1.5-6 4-7 2.5 1 4 4 4 7',
	corner: 'M12 4v16M5 7h14M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0zM8.5 20h7',
	relic: 'M12 3.5 15 9l-3 11.5L9 9zM9 9h6M7 21h10'
};

/** A settlement and a city (filled), centred on the origin. */
const SETTLEMENT = 'M-.22.2V-.04L0-.24.22-.04V.2z';
const CITY = 'M-.34.24V-.06L-.14-.24.06-.06V-.14L.2-.3.34-.14V.24z';

/** Tidewild's goal spots (T14–T17), in board units around their centre. */
const GOAL_ICONS = {
	/** A loom: a frame strung with warp. */
	weavers: 'M-.15-.15h.3v.3h-.3zM-.07-.15v.3M0-.15v.3M.07-.15v.3',
	/** Someone waiting: a head and shoulders. */
	kin: 'M0-.2a.07.07 0 1 1 0 .14.07.07 0 1 1 0-.14zM-.14.16a.14.14 0 0 1 .28 0z',
	/** A stepped wonder. */
	works: 'M-.18.14h.36L.12.04H.06L.03-.06h-.06L-.06.04h-.06z',
	/** A keep: a crenellated tower. */
	keeps: 'M-.12.15V-.1h.06v.05h.04v-.05h.04v.05h.04v-.05h.06v.25z'
} as const;

/** The colour of each good (resources, then Ashfleet's commodities): a custom property name. */
export const GOOD_VARS = [
	'--eh-forest',
	'--eh-hills',
	'--eh-pasture',
	'--eh-fields',
	'--eh-mountain',
	'--eh-paper',
	'--eh-cloth',
	'--eh-coin'
] as const;

const piece = (d: string, r: number): Glyph => ({
	d,
	viewBox: `${-r} ${-r} ${2 * r} ${2 * r}`,
	fill: true
});
const line = (d: string): Glyph => ({ d, viewBox: '0 0 24 24' });

export const EH = symbolSet({
	of: {
		settlement: {
			name: ['settlement', 'settlements'],
			glyph: piece(SETTLEMENT, 0.3),
			art: 'settlement'
		},
		city: { name: ['city', 'cities'], glyph: piece(CITY, 0.36), art: 'city' },
		card: {
			name: ['card', 'cards'],
			glyph: line(
				'M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5z'
			),
			art: 'back'
		},
		/** A short bar, filled in the seat's colour. */
		road: {
			name: ['road', 'roads'],
			glyph: { d: 'M2 15 20 6l2 3.5L4 18.5z', viewBox: '0 0 24 24', fill: true },
			art: 'road'
		},
		ship: { name: ['ship', 'ships'], glyph: line(SHIP), art: 'ship' },
		shield: {
			name: ['Shield', 'Shields'],
			glyph: line('M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z'),
			art: 'shield'
		},
		knight: { name: ['knight', 'knights'], glyph: line(DEV_ICONS.knight), art: 'knight' },
		weavers: { name: ['cloth', 'cloth'], glyph: piece(GOAL_ICONS.weavers, 0.22), art: 'loom' },
		kin: { name: ['kin', 'kin'], glyph: piece(GOAL_ICONS.kin, 0.22), art: 'kin' },
		works: { name: ['stage', 'stages'], glyph: piece(GOAL_ICONS.works, 0.22), art: 'works-5' },
		keeps: { name: ['keep', 'keeps'], glyph: piece(GOAL_ICONS.keeps, 0.22), art: 'keep' }
	}
});
