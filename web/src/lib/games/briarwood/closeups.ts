/** Briarwood's looks up close: the factions' warriors, their buildings and the cards' paintings. */
import { artFile, rows, SHELF, type CloseUps } from '#lib/skins/closeup.js';

export const briarwoodCloseUps: CloseUps = (root, hd) => [
	{
		id: 'warriors',
		label: 'Factions',
		says: 'Every faction’s warriors, carved as their own animal.',
		view: SHELF,
		pics: rows(
			['cat', 'eagle', 'otter', 'lizard'].map((a, s) => artFile(root, `${a}.seat-${s}`, hd)),
			['crow', 'mole', 'hedgehog'].map((a, s) => artFile(root, `${a}.seat-${s + 4}`, hd))
		)
	},
	{
		id: 'buildings',
		label: 'Buildings',
		says: 'Sawmills, roosts, dens and gardens for the clearings.',
		view: SHELF,
		pics: rows(
			['sawmill', 'roost', 'den'].map((b, s) => artFile(root, `${b}.seat-${s}`, hd)),
			['garden', 'market', 'citadel'].map((b, s) => artFile(root, `${b}.seat-${s + 3}`, hd))
		)
	},
	{
		id: 'cards',
		label: 'Cards',
		says: 'A painting for each suit.',
		view: SHELF,
		pics: rows(
			['fox', 'rabbit'].map((s) => artFile(root, `cardart-${s}`, hd)),
			['mouse', 'bird'].map((s) => artFile(root, `cardart-${s}`, hd))
		)
	}
];
