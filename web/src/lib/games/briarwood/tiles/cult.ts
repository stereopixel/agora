/** The Lizard Cult's tiles: Dawn's conspiracies and Day's rituals (RIVERFOLK.md RV10). Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { ofType } from '../plan.js';
import type { Kit } from './kit.js';

export function cultTiles(k: Kit): ActionItem[] {
	const { pub, legal, stage } = k;
	if (!pub.cult) return [];
	const dawn = stage?.type === 'dawn';
	const day = stage?.type === 'day';
	const has = (type: Parameters<typeof ofType>[1]) => ofType(legal, type).length > 0;
	const conspire = (ok: boolean, need: string) =>
		dawn ? (ok ? '' : need) : 'In Dawn, after the Outcast is set';
	const ritual = (kind: 'build' | 'recruit' | 'score' | 'sacrifice') =>
		ofType(legal, 'ritual').some((a) => a.ritual.type === kind);
	const rite = (ok: boolean, need: string) => (day ? need : 'In your Day');
	return [
		k.mode_(
			'crusade',
			'Crusade',
			'2 acolytes',
			has('crusade'),
			conspire(has('crusade'), 'Needs acolytes and an Outcast glade with your warriors'),
			'play',
			'any'
		),
		k.mode_(
			'crusadeMove',
			'Crusade, moving',
			'2 acolytes',
			ofType(legal, 'crusade').some((a) => a.step),
			conspire(has('crusade'), 'Needs acolytes and warriors in an Outcast glade'),
			'play',
			'any'
		),
		k.mode_(
			'convert',
			'Convert',
			'2 acolytes',
			has('convert'),
			conspire(has('convert'), 'Needs an enemy warrior in an Outcast glade'),
			'users',
			'any'
		),
		k.mode_(
			'sanctify',
			'Sanctify',
			'3 acolytes',
			has('sanctify'),
			conspire(has('sanctify'), 'Needs an enemy building in an Outcast glade'),
			'spark',
			'any'
		),
		k.mode_(
			'reveal',
			'Reveal',
			'cards',
			has('reveal'),
			rite(has('reveal'), 'No cards in hand'),
			'users',
			'any'
		),
		k.mode_(
			'ritualBuild',
			'Garden',
			'a revealed card',
			ritual('build'),
			rite(ritual('build'), 'Needs a revealed card matching a glade you rule'),
			'plus',
			'any'
		),
		k.mode_(
			'ritualRecruit',
			'Recruit',
			'a revealed card',
			ritual('recruit'),
			rite(ritual('recruit'), 'Needs a revealed card matching a glade'),
			'plus',
			'any'
		),
		k.mode_(
			'ritual',
			'Score or sacrifice',
			'a revealed card',
			ritual('score') || ritual('sacrifice'),
			rite(
				ritual('score') || ritual('sacrifice'),
				'Needs a revealed card and a garden of its suit, or a Bird'
			),
			'trophy',
			'any'
		)
	];
}
