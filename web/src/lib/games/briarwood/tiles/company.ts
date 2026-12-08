/** The Riverfolk Company's tiles: Day's funded deeds, and the services it sells (RIVERFOLK.md RV11). Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { ofType } from '../plan.js';
import type { Kit } from './kit.js';

export function companyTiles(k: Kit): ActionItem[] {
	const { pub, legal, stage } = k;
	if (!pub.company) return [];
	const day = stage?.type === 'day';
	const deed = (t: string) => ofType(legal, 'fund').some((a) => a.deed.type === t);
	const say = (ok: boolean, need: string) => (day ? (ok ? '' : need) : 'In your Day');
	return [
		k.mode_(
			'fundMove',
			'Move',
			'1 fund',
			deed('move'),
			say(deed('move'), 'Needs a fund and a warrior'),
			'play',
			'any'
		),
		k.mode_(
			'fundBattle',
			'Battle',
			'1 fund',
			deed('battle'),
			say(deed('battle'), 'Needs a fund and an enemy beside your warriors'),
			'play',
			'any'
		),
		k.mode_(
			'fundRecruit',
			'Recruit',
			'1 fund',
			deed('recruit'),
			say(deed('recruit'), 'Needs a fund and a river glade'),
			'plus',
			'any'
		),
		k.mode_(
			'fundPost',
			'Trade post',
			'2 funds',
			deed('post'),
			say(deed('post'), 'Needs two funds of the glade’s ruler, and a glade with no post'),
			'trophy',
			'any'
		),
		k.mode_(
			'fund',
			'Craft or draw',
			'funds',
			deed('craft') || deed('draw'),
			say(deed('craft') || deed('draw'), 'Needs a fund'),
			'users',
			'any'
		),
		k.mode_(
			'setPrices',
			'Prices',
			'free',
			ofType(legal, 'setPrices').length > 0,
			'Set at Dusk and in setup',
			'spark',
			'any'
		)
	];
}
