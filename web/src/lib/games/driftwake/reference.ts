/**
 * Driftwake's M16 Play page data (`StepCards` and `PointCards`). Pure.
 */
import type { Points } from '#lib/design/rulebook/PointCards.svelte';
import { RULES } from './data.js';

export const PLAY_STEPS: readonly [string, string][] = [
	['Plan', 'Pick a contract to take alone or share, swap one for 1 Credit, or stay at base.'],
	['Terms', 'Divide Prestige, Credits, bonus cards and hazard dice; everyone named must agree.'],
	[
		'Mission',
		'Roll hazard dice, then play cards and ship parts in order to meet every requirement.'
	],
	['Buy', 'Only the Mission Leader buys ship parts (4 sockets) and crew from the Armory.'],
	['Claim', 'Refresh your hand, then anyone who met a secret objective claims it for +1 Prestige.']
];

export type ScorePic = 'prestige' | 'objective' | 'hazard' | 'tiebreak';

export const SCORE_POINTS: (Points & { pic: ScorePic })[] = [
	{
		pic: 'prestige',
		name: 'Contracts',
		value: '1–4',
		per: 'Prestige per completed contract',
		end: `First to ${RULES.winPrestige} at turn end wins.`
	},
	{
		pic: 'objective',
		name: 'Objectives',
		value: '+1',
		per: 'Prestige when met & claimed',
		end: 'Must claim on the turn met.'
	},
	{
		pic: 'hazard',
		name: 'Hazard',
		value: '−1',
		per: 'Prestige per unblocked pip',
		end: 'Applies win or fail (min 0).'
	},
	{
		pic: 'tiebreak',
		name: 'Net worth',
		value: 'Tie',
		per: 'Credits + ship parts + crew',
		end: 'Breaks ties at 10+ Prestige.'
	}
];
