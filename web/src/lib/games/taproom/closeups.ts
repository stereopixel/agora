/** Taproom's looks up close: the guests, the tavern's rooms and the monks. */
import { artFile, rows, SHELF, type CloseUps } from '#lib/skins/closeup.js';

export const taproomCloseUps: CloseUps = (root, hd) => [
	{
		id: 'guests',
		label: 'Guests',
		says: 'Regulars, nobles and visitors, each with a portrait.',
		view: SHELF,
		pics: rows(
			['noble', 'guest-wealthy', 'guest-monk', 'brewer'].map((c) => artFile(root, `card-${c}`, hd))
		)
	},
	{
		id: 'rooms',
		label: 'Tavern',
		says: 'Every improvement you can make to your tavern.',
		view: SHELF,
		pics: rows(
			['brewer', 'barrel', 'cashbox', 'safe'].map((t) => artFile(root, `tile-${t}-up`, hd)),
			['server', 'storage', 'dishwasher', 'monk'].map((t) => artFile(root, `tile-${t}-up`, hd))
		)
	},
	{
		id: 'monks',
		label: 'Monks',
		says: 'The monks on the Monastery path, in every player’s colour.',
		view: SHELF,
		pics: rows([0, 1, 2, 3].map((s) => artFile(root, `monk.seat-${s}`, hd)))
	}
];
