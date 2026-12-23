/** Colossi's looks up close: the monuments, the buildings and the goods. */
import { artFile, rows, SHELF, type CloseUps } from '#lib/skins/closeup.js';

export const colossiCloseUps: CloseUps = (root) => [
	{
		id: 'monuments',
		label: 'Monuments',
		says: 'Seven works that never were, by day and by night.',
		view: SHELF,
		pics: rows(
			['tidegate-day', 'bull-day', 'skywheel-night', 'mountain-day'].map((m) =>
				artFile(root, `monument-${m}`, false)
			)
		)
	},
	{
		id: 'buildings',
		label: 'Buildings',
		says: 'A painting for every building of three ages.',
		view: SHELF,
		pics: rows(
			['golden-dome', 'sky-tower', 'camel-yards', 'war-fleet'].map((c) =>
				artFile(root, `card-${c}`, false)
			)
		)
	},
	{
		id: 'goods',
		label: 'Goods',
		says: 'Cedar, granite, copper, salt, dye, faience and incense.',
		view: SHELF,
		pics: rows(
			['cedar', 'granite', 'copper', 'salt'].map((g) => artFile(root, `mark-${g}`, false)),
			['dye', 'faience', 'incense'].map((g) => artFile(root, `mark-${g}`, false))
		)
	}
];
