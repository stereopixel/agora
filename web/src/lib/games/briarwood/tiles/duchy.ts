/** The Underground Duchy's tiles: Assembly, Parliament's ministers and the Sway (UNDERWORLD.md UW10). Pure. */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { ofType } from '../plan.js';
import {
	MINISTER_NAME,
	MINISTER_RANK,
	SWAY_CARDS,
	ministerMode,
	type MinisterKind
} from '../underworld.js';
import type { Kit } from './kit.js';

const KIND_LABEL: Record<MinisterKind, string> = {
	'raise-citadel': 'citadel',
	'raise-market': 'market',
	battle: 'battle',
	move: 'move',
	bank: 'bank cards',
	plain: ''
};

export function duchyTiles(k: Kit): ActionItem[] {
	const { pub, legal, stage } = k;
	const d = pub.duchy;
	if (!d) return [];
	const day = stage?.type === 'day';
	const left = Math.max(0, 2 - d.assembly);
	const assembly = d.step === 0;
	const act = (ok: boolean, need: string) =>
		day ? (assembly ? (ok ? '' : need) : 'Assembly is over') : 'In your Day';
	const has = (t: Parameters<typeof ofType>[1]) => ofType(legal, t).length > 0;
	const raises = (b: 'citadel' | 'market') => ofType(legal, 'raise').some((a) => a.building === b);
	const tiles: ActionItem[] = [
		k.mode_(
			'raise-citadel',
			'Citadel',
			'reveal a card',
			raises('citadel'),
			act(
				raises('citadel'),
				'Needs a card matching a glade you rule with a slot, and a citadel left'
			),
			'plus'
		),
		k.mode_(
			'raise-market',
			'Market',
			'reveal a card',
			raises('market'),
			act(
				raises('market'),
				'Needs a card matching a glade you rule with a slot, and a market left'
			),
			'plus'
		),
		k.direct(
			'burrow',
			'Recruit',
			`${left} left`,
			ofType(legal, 'burrow')[0],
			act(false, 'Assembly actions are spent'),
			'users'
		),
		k.mode_('march', 'Move', `${left} left`, has('march'), act(has('march'), 'Nothing can move')),
		k.mode_(
			'battle',
			'Battle',
			`${left} left`,
			has('battle'),
			act(has('battle'), 'No enemy beside your warriors')
		),
		k.mode_(
			'dig',
			'Dig',
			'a card',
			has('dig'),
			act(has('dig'), 'Needs a card matching a glade with no tunnel, and warriors in the Burrow')
		)
	];
	// Parliament: one tile per way a swayed minister can act.
	const seen = new Set<string>();
	for (const a of ofType(legal, 'minister')) {
		const kind: MinisterKind = !a.act
			? 'plain'
			: a.act.type === 'raise'
				? a.act.building === 'citadel'
					? 'raise-citadel'
					: 'raise-market'
				: a.act.type === 'battle'
					? 'battle'
					: a.act.type === 'march'
						? 'move'
						: 'bank';
		const key = `${a.minister}~${a.copy ?? '-'}~${kind}`;
		if (seen.has(key)) continue;
		seen.add(key);
		const name = MINISTER_NAME[a.copy ?? a.minister];
		const label = a.copy ? `Mayor as ${name}` : name;
		const sub = KIND_LABEL[kind];
		if (kind === 'plain') {
			tiles.push(k.direct(`min:${key}`, label, 'once', a, 'Not in Parliament', 'trophy'));
		} else {
			tiles.push(
				k.mode_(
					ministerMode(a.minister, a.copy, kind),
					label,
					sub,
					true,
					'Not in Parliament',
					'play'
				)
			);
		}
	}
	// Sway: only the ministers you can win over now; one greyed tile says why when none.
	const sways = d.unswayed.filter((m) => ofType(legal, 'sway').some((a) => a.minister === m));
	for (const m of sways) {
		const r = MINISTER_RANK[m];
		tiles.push(
			k.mode_(`sway-${m}`, `Sway ${MINISTER_NAME[m]}`, `${SWAY_CARDS[r]} cards`, true, '', 'spark')
		);
	}
	if (!sways.length && d.unswayed.length)
		tiles.push(
			k.mode_(
				'sway',
				'Sway a minister',
				'2 to 4 cards',
				false,
				d.step < 2 && day
					? 'After Parliament'
					: 'Needs 2, 3 or 4 cards, each with a glade of its suit holding your piece, and a crown left',
				'spark'
			)
		);
	return tiles;
}
