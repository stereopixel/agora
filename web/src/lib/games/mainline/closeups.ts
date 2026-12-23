/** Mainline's looks up close: the train cards, the map and everyone's trains and stations. */
import { artFile, rows, SHELF, type CloseUps } from '#lib/skins/closeup.js';

export const mainlineCloseUps: CloseUps = (root, hd) => [
	{
		id: 'cards',
		label: 'Cards',
		says: 'A carriage in every colour, and the locomotive that stands for them all.',
		view: SHELF,
		pics: rows(
			['locomotive', 'red'].map((c) => artFile(root, `card-${c}`, hd)),
			['blue', 'yellow', 'green'].map((c) => artFile(root, `card-${c}`, hd))
		)
	},
	{
		id: 'map',
		label: 'Map',
		says: 'Europe, painted coast by coast.',
		view: [620, 610, 800, 500],
		pics: [{ src: artFile(root, 'map', false), x: 0, y: 0, w: 2048, h: 1536 }]
	},
	{
		id: 'pieces',
		label: 'Trains',
		says: 'Trains and stations in every player’s colour.',
		view: SHELF,
		pics: rows(
			[0, 1, 2, 3].map((s) => artFile(root, `station.seat-${s}`, false)),
			[0, 1, 2, 3].map((s) => artFile(root, `train.seat-${s}`, false))
		)
	}
];
