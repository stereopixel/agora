/** The Alliance's tiles: Dawn's rising, Day's actions and Dusk's night raids (RULES.md R8). Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { RULES, UNREST } from '../data.js';
import { ofType } from '../plan.js';
import type { Kit } from './kit.js';

export function allianceTiles(k: Kit): ActionItem[] {
	const { pub, legal, stage } = k;
	if (!pub.alliance) return [];
	const at = (type: 'dawn' | 'dusk', step: number) => stage?.type === type && stage.step === step;
	const day = stage?.type === 'day';
	const has = (type: Parameters<typeof ofType>[1]) => ofType(legal, type).length > 0;
	const placed = UNREST - pub.alliance.unrest;
	const raid = (ok: boolean, need: string) =>
		at('dusk', 0) ? (ok ? '' : need) : 'At Dusk, one per captain';
	return [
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
		),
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
		),
		k.mode_(
			'rally',
			'Rally',
			'card → supporter',
			has('rally'),
			day ? 'No cards in hand' : 'In your Day',
			'users',
			'any'
		),
		k.mode_(
			'drill',
			'Drill',
			'card · captain',
			has('drill'),
			day ? 'Needs a card matching a den, and a spare warrior' : 'In your Day',
			'shield',
			'any'
		),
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
			'a raid · at a den',
			has('raidRecruit'),
			raid(has('raidRecruit'), 'No den, or no warriors left'),
			'play',
			'any'
		),
		k.mode_(
			'organise',
			'Organise',
			'warrior → unrest',
			has('organise'),
			raid(has('organise'), 'Needs a warrior in a calm glade'),
			'play',
			'any'
		)
	];
}
