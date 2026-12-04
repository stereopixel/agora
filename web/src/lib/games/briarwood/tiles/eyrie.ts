/** The Eyrie's tiles: a column of the Edict each, and disgrace (RULES.md R7.5, R7.7). Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { COLUMNS, COLUMN_NAME } from '../data.js';
import { stuckLine } from '../edict.js';
import { edictActions, ofType } from '../plan.js';
import type { Kit } from './kit.js';

export function eyrieTiles(k: Kit): ActionItem[] {
	const now = k.stage?.type === 'day' ? COLUMNS[k.turn!.column] : null;
	return [
		...COLUMNS.map((c) =>
			k.mode_(
				`col-${c}`,
				COLUMN_NAME[c],
				'Edict',
				edictActions(k.legal, c).some((a) => a.type !== 'disgrace'),
				!now
					? 'Carried out in your Day'
					: c === now
						? (stuckLine(k.pub, k.me) ?? 'Nothing left in this column')
						: COLUMNS.indexOf(c) < COLUMNS.indexOf(now)
							? 'Done'
							: 'Left to right: not yet'
			)
		),
		k.direct(
			'disgrace',
			'Disgrace',
			'can’t carry it out',
			ofType(k.legal, 'disgrace')[0],
			'Only when a card can’t be carried out',
			'alert'
		)
	];
}
