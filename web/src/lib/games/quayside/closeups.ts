/** Quayside's looks up close: the town itself, the trades' tiles and what players put on lots. */
import { artFile, rows, SHELF, type CloseUps } from '#lib/skins/closeup.js';

const TRADES = [
	['bakery', 'brewery', 'cooper', 'fishmonger'],
	['ropewalk', 'sailmaker', 'tavern', 'warehouse']
];

export const quaysideCloseUps: CloseUps = (root, hd) => [
	{
		id: 'town',
		label: 'Town',
		says: 'Canals, bridges and quays, painted street by street.',
		view: [560, 300, 800, 500],
		pics: [{ src: artFile(root, 'town', hd), x: 0, y: 0, w: 1920, h: 1080 }]
	},
	{
		id: 'trades',
		label: 'Trades',
		says: 'A painted tile for every trade.',
		view: SHELF,
		pics: rows(...TRADES.map((r) => r.map((t) => artFile(root, `tile-${t}`, hd))))
	},
	{
		id: 'pieces',
		label: 'Pieces',
		says: 'What stands on your lots, in your colour.',
		view: SHELF,
		pics: rows(
			...['shop', 'flag'].map((p) => [0, 1, 2, 3].map((s) => artFile(root, `${p}.seat-${s}`, hd)))
		)
	}
];
