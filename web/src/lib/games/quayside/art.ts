/**
 * Quayside's art: one line icon per trade (24-unit grid, drawn with a 1.75 stroke like the rest
 * of the icon set) and the board's landmarks. Original drawings.
 */

/** By trade index (see `TRADES` in `#lib/engine/quayside.js`). */
export const TRADE_ICONS: string[] = [
	// Chandler: a candle
	'M9.5 10h5v10h-5zM12 10V7.5M12 3.5c1.3 1.4 1.3 2.6 0 3.8-1.3-1.2-1.3-2.4 0-3.8zM7 20h10',
	// Sailmaker: a sail on a mast
	'M11 3v16M11 4.5c4.5 3 7 8 7 12.5h-7M11 8c-2.5 2.5-4 5.5-4 9h4M5 20.5h14',
	// Lanterns: a hanging lantern
	'M9 8h6l1 2.5v7L15 20H9l-1-2.5v-7zM10 5h4l1 3M10 5l-1 3M12 5V2.5M8 10.5h8M8 17.5h8',
	// Fishmonger: a fish
	'M3 12c3-4.2 8.5-5.2 12.5-2.8L20 6v12l-4.5-3.2C11.5 17.2 6 16.2 3 12zM7.5 11.2h.01',
	// Bakery: a loaf
	'M3.5 15.5a8.5 5.5 0 0 1 17 0V19H3.5zM8 11l1.2 3M12 10v3.2M16 11l-1.2 3',
	// Cooper: a barrel
	'M7 3.5h10c1.4 2.6 2 5.5 2 8.5s-.6 5.9-2 8.5H7c-1.4-2.6-2-5.5-2-8.5s.6-5.9 2-8.5zM5.4 8.5h13.2M5.4 15.5h13.2',
	// Ropewalk: two twisted strands
	'M3 9c2.2-2.6 4.3-2.6 6 0s3.8 2.6 6 0 4-2.6 6 0M3 15c2.2-2.6 4.3-2.6 6 0s3.8 2.6 6 0 4-2.6 6 0',
	// Smokehouse: a hut with smoke
	'M4 20.5V12l6-5 6 5v8.5zM8.5 20.5v-4.5h3v4.5M17 8.5c0-2 2-2 2-4M20 10c0-2 1.5-2 1.5-4.2',
	// Tavern: a tankard
	'M5 8h10v11a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 5 19zM15 10.5h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M8.5 11v6.5M11.5 11v6.5M5 8c0-2.2 2.2-3.5 5-3.5s5 1.3 5 3.5',
	// Shipyard: an anchor
	'M12 7v13.5M12 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8.5 10.5h7M4.5 14c0 4 3.6 6.5 7.5 6.5s7.5-2.5 7.5-6.5M3 15.5 4.5 14l1.5 1.5M18 15.5l1.5-1.5 1.5 1.5',
	// Warehouse: a store with a big door
	'M3 20.5V9.5l9-5.5 9 5.5v11M7 20.5v-8h10v8M7 15h10M7 17.8h10',
	// Brewery: a flask of malt
	'M9.5 3h5M10.5 3v5.5L5.8 17.2a2.4 2.4 0 0 0 2.1 3.5h8.2a2.4 2.4 0 0 0 2.1-3.5l-4.7-8.7V3M7.8 14h8.4'
];

/** Landmarks drawn on the board's non-lot cells (by name from the map). */
export const LANDMARKS: Record<string, string> = {
	well: 'M12 12m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M12 12m-2.6 0a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0-5.2 0',
	fountain:
		'M12 12m-7 0a7 7 0 1 0 14 0a7 7 0 1 0-14 0M12 8v8M8 12h8M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
	customs: 'M4 19.5h16M5.5 19.5v-8M18.5 19.5v-8M3.5 11.5h17L12 5zM9.5 19.5v-5h5v5'
};
