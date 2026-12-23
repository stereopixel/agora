/**
 * Pure data for Taproom's Play page (`Reference.svelte`): the evening phases for
 * `StepCards` and what scores for `PointCards`. Every number comes from `rules.json`.
 */
import type { Points } from '#lib/design/rulebook/PointCards.svelte';
import { RULES } from './data.js';

export const PLAY_STEPS: readonly (readonly [string, string])[] = [
	['Bonus', 'The Moon gives everyone something.'],
	['Draw', 'Your deck fills your tables. A Counter Guest lets you draw again.'],
	['Dice', 'Take one die, pass the coaster left, four times.'],
	['Plan', 'Place every die. A Dishwasher lifts one by 1, never past 6.'],
	['Serve', 'One at a time: collect your dice, then spend.']
];

export type ScorePic = 'noble' | 'guest' | 'table' | 'server' | 'regular';

export const SCORE_POINTS: (Points & { pic: ScorePic })[] = [
	{
		pic: 'noble',
		name: 'Noble',
		value: String(RULES.noble.vp),
		per: 'each card',
		end: '9 Beer, or an improved tile'
	},
	{
		pic: 'guest',
		name: 'Guests',
		value: '1–4',
		per: 'as printed',
		end: 'won over with Beer'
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
		end: 'worth sending away'
	}
];
