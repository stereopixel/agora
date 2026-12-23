/** The Alliance's tiles: Dawn's rising, Day's actions and Dusk's night raids (RULES.md R8). Pure. */
import { RULES, UNREST } from '../data.js';
import { ofType } from '../plan.js';
import { inStep, type Kit, type Tile } from './kit.js';

export function allianceTiles(k: Kit): Tile[] {
	const { pub, legal, stage } = k;
	if (!pub.alliance) return [];
	const at = (type: 'dawn' | 'dusk', step: number) => stage?.type === type && stage.step === step;
	const day = stage?.type === 'day';
	const has = (type: Parameters<typeof ofType>[1]) => ofType(legal, type).length > 0;
	const placed = UNREST - pub.alliance.unrest;
	const raid = (ok: boolean, need: string) =>
		at('dusk', 0) ? (ok ? '' : need) : 'At Dusk, one per captain';
	return [
		...inStep('rise', [
			k.mode_(
				'uprise',
				'Rise up',
				'2 supporters',
				has('uprising'),
				at('dawn', 0)
					? 'Needs a restless glade, a den of its suit and two supporters of it'
					: 'At the start of Dawn',
				'spark',
				'any'
			)
		]),
		...inStep('stir', [
			k.mode_(
				'stir',
				'Stir unrest',
				placed < UNREST
					? `${RULES.unrestCost[placed]} supp. · +${RULES.unrestPoints[placed]}`
					: 'all out',
				has('stir'),
				at('dawn', 1) ? 'Not enough matching supporters' : 'In Dawn, after any uprisings',
				'plus',
				'any'
			)
		]),
		...inStep('day', [
			k.mode_(
				'rally',
				'Rally',
				'spend a card',
				has('rally'),
				day ? 'No cards in hand' : 'In your Day',
				'users',
				'any'
			),
			k.mode_(
				'drill',
				'Drill',
				'spend a card',
				has('drill'),
				day ? 'Needs a card matching a den, and a spare warrior' : 'In your Day',
				'shield',
				'any'
			)
		]),
		...inStep('raids', [
			k.mode_(
				'raidMove',
				'Night move',
				'a raid',
				has('raidMove'),
				raid(has('raidMove'), 'Nothing can move'),
				'play',
				'any'
			),
			k.mode_(
				'battle',
				'Night battle',
				'a raid',
				has('battle'),
				raid(has('battle'), 'No enemy beside your warriors'),
				'play',
				'any'
			),
			k.mode_(
				'raidRecruit',
				'Recruit',
				'a raid',
				has('raidRecruit'),
				raid(has('raidRecruit'), 'No den, or no warriors left'),
				'play',
				'any'
			),
			k.mode_(
				'organise',
				'Organise',
				'a warrior',
				has('organise'),
				raid(has('organise'), 'Needs a warrior in a calm glade'),
				'play',
				'any'
			)
		])
	];
}
