/** Emberholm's looks up close: the land, what players build on it, and the goods' cards. */
import { artFile, rows, SHELF, type CloseUps } from '#lib/skins/closeup.js';

const SQ3 = Math.sqrt(3);
/** Three rows of hexes, as the island lays them: a hex's corner is 1 unit from its centre. */
const LAND = [
	['mountain', 'forest', 'hills', 'pasture'],
	['pasture-2', 'fields', 'mountain-2', 'forest-2', 'fields-2'],
	['forest', 'hills-2', 'pasture', 'desert']
];

export const emberholmCloseUps: CloseUps = (root, hd) => [
	{
		id: 'land',
		label: 'Land',
		says: 'Forest, hills, pasture, fields and mountains, each hex its own painting.',
		view: [-2.72, -1.7, 5.44, 3.4],
		pics: LAND.flatMap((r, y) =>
			r.map((t, i) => ({
				src: artFile(root, `land/${t}`, hd),
				x: (i - (r.length - 1) / 2) * SQ3 - SQ3 / 2,
				y: (y - 1) * 1.5 - 1,
				w: SQ3,
				h: 2,
				fill: true
			}))
		)
	},
	{
		id: 'pieces',
		label: 'Pieces',
		says: 'Settlements, cities, ships and knights, in every player’s colour.',
		view: SHELF,
		pics: rows(
			['settlement.seat-0', 'city.seat-1', 'ship.seat-2'].map((p) => artFile(root, p, hd)),
			['militia.seat-0', 'veteran.seat-1', 'champion.seat-2'].map((p) => artFile(root, p, hd))
		)
	},
	{
		id: 'cards',
		label: 'Goods',
		says: 'The cards you hold all game.',
		view: SHELF,
		pics: rows(
			['lumber', 'brick', 'wool', 'grain', 'ore'].map((c) => artFile(root, `cards/${c}`, hd))
		)
	}
];
