/** The Marquise's tiles (RULES.md R6.5). Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { RULES, WORKS, WORKS_NAME } from '../data.js';
import { ofType } from '../plan.js';
import type { Kit } from './kit.js';

export function marquiseTiles(k: Kit): ActionItem[] {
	const { pub, legal, turn, stage } = k;
	const none = stage?.type === 'day' && (turn?.actions ?? 0) === 0 ? 'No actions left' : null;
	return [
		k.mode_(
			'march',
			'March',
			'up to 2 moves',
			ofType(legal, 'march').length > 0,
			none ?? 'Nothing can move'
		),
		k.mode_(
			'battle',
			'Battle',
			'1 action',
			ofType(legal, 'battle').length > 0,
			none ?? 'No enemy beside your warriors'
		),
		k.direct(
			'recruit',
			'Recruit',
			'once a turn',
			ofType(legal, 'recruit')[0],
			none ?? (turn?.recruited ? 'Once a turn' : 'No lodge, or no warriors left'),
			'users'
		),
		...WORKS.map((w, i) => {
			const built = pub.marquise?.built[i] ?? 6;
			return k.mode_(
				`build-${w}`,
				WORKS_NAME[w],
				built < 6
					? `${RULES.worksCost[built]} timber · +${RULES.worksPoints[i][built]}`
					: 'all built',
				ofType(legal, 'build').some((a) => a.works === w),
				none ??
					(built >= 6 ? 'All six are built' : 'Needs a ruled glade with a slot and the timber'),
				'plus'
			);
		}),
		k.mode_(
			'overtime',
			'Overtime',
			'card · +1 timber',
			ofType(legal, 'overtime').length > 0,
			none ?? 'Needs a card matching a mill'
		),
		k.mode_(
			'hawk',
			'Extra action',
			'Bird card',
			ofType(legal, 'hawk').length > 0,
			'Needs a Bird card'
		)
	];
}
