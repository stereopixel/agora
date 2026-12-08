/** The actions on your mat: your faction's, then what your cards give. Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { actionHelp } from '../explain.js';
import { ofType } from '../plan.js';
import { allianceTiles } from './alliance.js';
import { companyTiles } from './company.js';
import { corvidTiles } from './corvid.js';
import { cultTiles } from './cult.js';
import { duchyTiles } from './duchy.js';
import { cardTiles } from './cards.js';
import { PLOTS, PLOT_NAME } from './corvid.js';
import { exposable } from '../underworld.js';
import { eyrieTiles } from './eyrie.js';
import { kitFor, type TileInput } from './kit.js';
import { marquiseTiles } from './marquise.js';
import { vagabondTiles } from './vagabond.js';

const OF = {
	marquise: marquiseTiles,
	eyrie: eyrieTiles,
	alliance: allianceTiles,
	vagabond: vagabondTiles,
	vagabond2: vagabondTiles,
	cult: cultTiles,
	company: companyTiles,
	corvid: corvidTiles,
	duchy: duchyTiles
};

export function actionTiles(input: TileInput): ActionItem[] {
	const faction = input.pub.players[input.me]?.faction;
	if (!faction) return [];
	const kit = kitFor(input, faction);
	// Rows stay put: with the Company at the table, everyone else's Buy tile is always there,
	// greyed except in the window at the start of their Dawn.
	const buy =
		input.pub.company && faction !== 'company'
			? [
					kit.mode_(
						'buy',
						'Buy a service',
						'warriors',
						ofType(input.legal, 'buy').length > 0,
						'At the start of your Dawn, when the Company sells something',
						'plus',
						'any'
					)
				]
			: [];
	// Exposure (UW11.2.4): any enemy beside a face-down plot, on their own turn.
	const near = faction === 'corvid' ? [] : exposable(input.pub, input.me);
	const expose = near.length
		? PLOTS.map((p) =>
				kit.mode_(
					`expose-${p}`,
					`Expose: ${PLOT_NAME[p]}`,
					'a card',
					true,
					'Needs a card matching a glade with a face-down plot and a piece of yours',
					'spark',
					'any'
				)
			)
		: [];
	return [...buy, ...OF[faction](kit), ...expose, ...cardTiles(kit)].map((i) => ({
		...i,
		short: i.why ?? undefined,
		help: actionHelp(i.id)
	}));
}
