/** The named areas of your side of the table, and what each one's heading explains. Pure. */
import type { Faction } from '#lib/engine/briarwood.js';
import { RULES } from './data.js';

export interface ZoneWords {
	title: string;
	help: string;
}

export const CARDS_ZONE: ZoneWords = {
	title: 'Your cards',
	help: `Tap a card to read it or craft it. Only you see them. At Dusk you discard down to ${RULES.handLimit}.`
};
export const SUPPORTERS_ZONE: ZoneWords = {
	title: 'Your supporters',
	help: 'Cards you spend for their suit to rise up and stir unrest. They are not part of your hand.'
};
export const ITEMS_ZONE: ZoneWords = {
	title: 'Your items',
	help: 'You act by exhausting items. Dashed ones are exhausted until you refresh them; struck ones are damaged until repaired.'
};
export const ACTIONS_ZONE: ZoneWords = {
	title: 'Actions',
	help: 'What you can do. A greyed one says why not. Pick one, tap the woods, then confirm under the board.'
};
export const FACTION_ZONE: Record<Faction, ZoneWords> = {
	marquise: {
		title: 'Buildings',
		help: 'Your three building tracks. The ringed space is the next one: the timber it costs and the points it scores.'
	},
	eyrie: {
		title: 'Your Edict',
		help: 'In your Day you carry out every card here, left column first, or fall into disgrace.'
	},
	alliance: {
		title: 'Unrest and dens',
		help: 'The unrest track (points scored and supporters spent), the dens still to raise and your captains.'
	},
	vagabond: {
		title: 'Friends and quests',
		help: 'Where each faction stands with you, and the quests you can complete with the right two items.'
	}
};
