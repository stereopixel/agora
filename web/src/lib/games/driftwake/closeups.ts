/** Driftwake's looks up close: the contracts, the crew and the cards that fly the ship. */
import { artFile, rows, SHELF, type CloseUps } from '#lib/skins/closeup.js';

export const driftwakeCloseUps: CloseUps = (root, hd) => [
	{
		id: 'contracts',
		label: 'Contracts',
		says: 'A scene for each kind of job.',
		view: SHELF,
		pics: rows(
			['haul', 'rescue'].map((c) => artFile(root, `contract-${c}`, hd)),
			['bounty', 'survey'].map((c) => artFile(root, `contract-${c}`, hd))
		)
	},
	{
		id: 'crew',
		label: 'Crew',
		says: 'A portrait for everyone you can hire.',
		view: SHELF,
		pics: rows([1, 2, 3, 4].map((c) => artFile(root, `crew-${c}`, hd)))
	},
	{
		id: 'ship',
		label: 'Ship',
		says: 'Reactors, thrusters, shields and the damage they take.',
		view: SHELF,
		pics: rows(['reactor', 'thruster', 'shield', 'miss'].map((c) => artFile(root, `card-${c}`, hd)))
	}
];
