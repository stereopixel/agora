/** Hedgerow's looks up close: the birds, the reserve and what they eat. */
import { artFile, rows, SHELF, type CloseUps } from '#lib/skins/closeup.js';

export const hedgerowCloseUps: CloseUps = (root, hd) => [
	{
		id: 'birds',
		label: 'Birds',
		says: 'All 180 birds, each painted as a field guide would.',
		view: SHELF,
		pics: rows(
			['wren', 'kingfisher', 'barn-owl'].map((b) => artFile(root, `bird-${b}`, hd)),
			['robin', 'lapwing', 'goldfinch'].map((b) => artFile(root, `bird-${b}`, hd))
		)
	},
	{
		id: 'reserve',
		label: 'Reserve',
		says: 'The copse, the meadow and the mere.',
		view: [0, 0, 900, 562],
		pics: ['copse', 'meadow', 'mere'].map((h, i) => ({
			src: artFile(root, `reserve-${h}`, hd),
			x: 0,
			y: i * 188,
			w: 1110,
			h: 185
		}))
	},
	{
		id: 'food',
		label: 'Food',
		says: 'Five foods and the egg.',
		view: SHELF,
		pics: rows(
			['grub', 'seed', 'berry'].map((f) => artFile(root, f, hd)),
			['fish', 'vole', 'egg'].map((f) => artFile(root, f, hd))
		)
	}
];
