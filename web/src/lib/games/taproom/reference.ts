/**
 * Pure data for Taproom's redesigned Play page (`Reference.svelte`): the evening phases for
 * `StepCards` and what scores for `PointCards`. Every number comes from `rules.json`.
 */
import type { Points } from '#lib/design/rulebook/PointCards.svelte';
import { RULES } from './data.js';

export const PLAY_STEPS: readonly (readonly [string, string])[] = [
	['Bonus', 'Move the Moon; everyone takes its evening bonus.'],
	['Draw', 'Flip your deck until every table is full. Nobles share one table.'],
	['Dice', 'Roll Server dice; pick 1 white die and pass coasters left four times.'],
	['Plan', 'Place all dice at once. Dishwashers lift a die by +1 (max 6).'],
	['Serve', 'In turn, collect dice for Thalers, Beer & Monk steps, then spend.']
];

export type ScorePic = 'noble' | 'guest' | 'table' | 'server' | 'regular';

export const SCORE_POINTS: (Points & { pic: ScorePic })[] = [
	{
		pic: 'noble',
		name: 'Noble',
		value: String(RULES.noble.vp),
		per: 'each card',
		end: 'counted in deck & discard'
	},
	{
		pic: 'guest',
		name: 'Guests',
		value: '1–4',
		per: 'printed VP',
		end: 'recruited with Beer'
	},
	{
		pic: 'table',
		name: 'Table & Brewer',
		value: '2',
		per: 'each card',
		end: '5 or 6 Thalers to buy'
	},
	{
		pic: 'server',
		name: 'Server & Dishwasher',
		value: '1',
		per: 'each card',
		end: '3 or 4 Thalers to buy'
	},
	{
		pic: 'regular',
		name: 'Regulars & Barbacks',
		value: '0',
		per: 'each card',
		end: 'thin with Service Denied'
	}
];
