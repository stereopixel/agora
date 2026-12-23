/** Pure data for Colossi's rules pages; every number comes from `rules.json`. */
import type { Points } from '#lib/design/rulebook/PointCards.svelte';
import type { Family } from '#lib/engine/colossi.js';
import { RULES } from './data.js';

/** A building pictured for something: its number in `RULES.buildings`. */
export const named = (name: string) => RULES.buildings.findIndex((b) => b.name === name);

/** What a picked card can do. */
export const DEEDS: readonly (readonly [string, string])[] = [
	['Build it', 'Pay what its corner shows. It stands in your city for the rest of the game.'],
	['Raise a stage', 'Bury the card under your monument and pay for the next stage instead.'],
	['Sell it', `Throw it away, face down, for ${RULES.sale} coins.`]
];

/** What each kind of building is for, with one of them. */
export const KINDS: readonly { family: Family; name: string; says: string; show: string }[] = [
	{ family: 'raw', name: 'Raw materials', says: 'make goods every turn', show: 'Cedar Grove' },
	{ family: 'craft', name: 'Crafts', says: 'make the finer goods', show: 'Faience Kiln' },
	{ family: 'civic', name: 'Civic', says: 'score points', show: 'Hanging Groves' },
	{
		family: 'trade',
		name: 'Trade',
		says: 'bring coins, cheaper goods and more',
		show: 'Camel Yards'
	},
	{ family: 'war', name: 'War', says: 'give strength for conflicts', show: 'Hill Fort' },
	{ family: 'learning', name: 'Learning', says: 'signs that score in sets', show: 'Chart Room' },
	{
		family: 'guild',
		name: 'Guilds',
		says: 'third age only: score for what stands around you',
		show: "Captains' Guild"
	}
];

const [one, two, three] = RULES.victory;
export const SCORING: Points[] = [
	{
		name: 'Conflicts',
		value: `${one}, ${two}, ${three}`,
		per: `for each one won in the first, second and third age; ${RULES.defeat} for each lost`
	},
	{ name: 'Treasury', value: '1', per: 'for every 3 coins' },
	{ name: 'Monument', value: '+', per: 'what its raised stages show' },
	{ name: 'Civic', value: '+', per: 'what each building shows' },
	{
		name: 'Learning, alike',
		value: '1, 4, 9',
		per: 'for 1, 2 or 3 of one sign, and 16 for a fourth'
	},
	{ name: 'Learning, a set', value: '7', per: 'for each set of all three signs, as well' },
	{ name: 'Trade and guilds', value: '+', per: 'for what each counts' }
];
