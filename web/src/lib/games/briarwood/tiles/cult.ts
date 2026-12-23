/** The Lizard Cult's tiles: Dawn's conspiracies and Day's rituals (RIVERFOLK.md RV10). Pure. */
import { ofType } from '../plan.js';
import { inStep, type Kit, type Tile } from './kit.js';

export function cultTiles(k: Kit): Tile[] {
	const { pub, legal, stage } = k;
	if (!pub.cult) return [];
	const dawn = stage?.type === 'dawn';
	const day = stage?.type === 'day';
	const has = (type: Parameters<typeof ofType>[1]) => ofType(legal, type).length > 0;
	const conspire = (ok: boolean, need: string) =>
		dawn ? (ok ? '' : need) : 'In Dawn, after the Outcast is set';
	const ritual = (kind: 'build' | 'recruit' | 'score' | 'sacrifice') =>
		ofType(legal, 'ritual').some((a) => a.ritual.type === kind);
	const rite = (need: string) => (day ? need : 'In your Day');
	const lost = pub.cult.hated ? 1 : 0;
	const price = (n: number) => `${n - lost} acolyte${n - lost > 1 ? 's' : ''}`;
	return [
		...inStep('conspire', [
			k.mode_(
				'crusade',
				'Crusade',
				price(2),
				has('crusade'),
				conspire(
					false,
					'Needs acolytes, and warriors in an Outcast glade with a fight or a way out'
				),
				'play',
				'any'
			),
			k.mode_(
				'convert',
				'Convert',
				price(2),
				has('convert'),
				conspire(false, 'Needs acolytes, and an enemy warrior in an Outcast glade'),
				'users',
				'any'
			),
			k.mode_(
				'sanctify',
				'Sanctify',
				price(3),
				has('sanctify'),
				conspire(false, 'Needs acolytes, and an enemy building in an Outcast glade'),
				'spark',
				'any'
			)
		]),
		...inStep('reveal', [
			k.mode_(
				'reveal',
				'Reveal cards',
				'a ritual each',
				has('reveal'),
				rite('No cards in hand'),
				'users',
				'any'
			)
		]),
		...inStep('rites', [
			// cards kept back can still be shown
			...(pub.cult.revealed.length + pub.cult.used.length && has('reveal')
				? [k.mode_('reveal', 'Reveal more', 'a ritual each', true, '', 'users', 'any')]
				: []),
			k.mode_(
				'ritualBuild',
				'Garden',
				'a card',
				ritual('build'),
				rite('Needs a revealed card matching a glade you rule, with a slot'),
				'plus',
				'any'
			),
			k.mode_(
				'ritualRecruit',
				'Recruit',
				'a card',
				ritual('recruit'),
				rite('Needs a revealed card matching a glade'),
				'plus',
				'any'
			),
			k.mode_(
				'ritualScore',
				'Score',
				'spends it',
				ritual('score'),
				rite('Needs a revealed card of a suit not scored this turn'),
				'trophy',
				'any'
			),
			k.mode_(
				'ritualSacrifice',
				'Sacrifice',
				'a Bird card',
				ritual('sacrifice'),
				rite('Needs a revealed Bird card and a warrior'),
				'users',
				'any'
			)
		])
	];
}
