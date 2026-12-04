/** The actions on your mat: your faction's, then what your cards give. Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { actionHelp } from '../explain.js';
import { allianceTiles } from './alliance.js';
import { cardTiles } from './cards.js';
import { eyrieTiles } from './eyrie.js';
import { kitFor, type TileInput } from './kit.js';
import { marquiseTiles } from './marquise.js';
import { vagabondTiles } from './vagabond.js';

const OF = {
	marquise: marquiseTiles,
	eyrie: eyrieTiles,
	alliance: allianceTiles,
	vagabond: vagabondTiles
};

export function actionTiles(input: TileInput): ActionItem[] {
	const faction = input.pub.players[input.me]?.faction;
	if (!faction) return [];
	const kit = kitFor(input, faction);
	return [...OF[faction](kit), ...cardTiles(kit)].map((i) => ({
		...i,
		short: i.why ?? undefined,
		help: actionHelp(i.id)
	}));
}
