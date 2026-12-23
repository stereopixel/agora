/** The Vagabond's tiles: each exhausts items (RULES.md R9.4, R9.5, R9.8). Pure. */
import type { ActionItem } from '#lib/design/action.js';
import { CHARACTER, RULES, vagabondFor } from '../data.js';
import { ofType } from '../plan.js';
import type { Item } from '#lib/engine/briarwood.js';
import type { Mode } from '../table.types.js';
import { inStep, type Kit, type Tile } from './kit.js';

export function vagabondTiles(k: Kit): Tile[] {
	const { pub, legal, stage } = k;
	const w = vagabondFor(pub, k.faction);
	if (!w) return [];
	const day = stage?.type === 'day';
	const has = (type: Parameters<typeof ofType>[1]) => ofType(legal, type).length > 0;
	const add = (
		id: Mode,
		label: string,
		cost: string,
		ok: boolean,
		need: string,
		icon: ActionItem['icon'] = 'play'
	) => k.mode_(id, label, cost, ok, day ? need : 'In your Day', icon);
	const forest = w.place !== null && 'forest' in w.place ? 'You are in a forest' : null;
	const owns = (item: Item) => w.items.some((x) => x.item === item);
	if (stage?.type === 'dawn' && stage.step === 1)
		return inStep('slink', [
			k.mode_('slink', 'Slink', 'free', has('slink'), 'Nowhere to go', 'play', 'any')
		]);
	const out = [
		add(
			'travel',
			'Move',
			'boots',
			has('travel'),
			'Needs a ready boots, and a second one to move into Hostile warriors'
		),
		add(
			'battle',
			'Battle',
			'sword',
			has('battle'),
			forest ?? 'Needs a ready sword and an enemy in your glade'
		),
		k.direct(
			'explore',
			'Explore',
			'torch · +1',
			ofType(legal, 'explore')[0],
			forest ?? 'Needs a ready torch in a glade with a ruin item',
			'plus'
		),
		add(
			'aid',
			'Aid',
			'a card',
			has('aid'),
			forest ?? 'Needs a ready item, a matching card and a player in your glade',
			'users'
		),
		add(
			'quest',
			'Quest',
			'two items',
			has('quest'),
			forest ?? 'Needs a quest of your glade’s suit and its two items ready',
			'trophy'
		),
		// a tool you have never had is no use listing
		...(!owns('crossbow')
			? []
			: [
					add(
						'strike',
						'Strike',
						'crossbow',
						has('strike'),
						forest ?? 'Needs a ready crossbow and an enemy in your glade'
					)
				]),
		...(!owns('hammer')
			? []
			: [
					add(
						'repair',
						'Repair',
						'hammer',
						has('repair'),
						'Needs a ready hammer and a damaged item',
						'shield'
					)
				])
	];
	if (w.character) {
		const id = (
			{
				pickpocket: 'lift',
				mender: 'oddJobs',
				warden: 'lieLow',
				vagrant: 'instigate',
				scoundrel: 'scorch',
				arbiter: null
			} as const
		)[w.character];
		const need = {
			pickpocket: 'Needs a ready torch and a player with cards in your glade',
			mender: 'Needs a ready torch and a matching card in the discards',
			warden: 'Needs a ready torch and a damaged item',
			vagrant: 'Needs a ready torch and two players with pieces in your glade',
			scoundrel: 'Needs a ready torch and a glade not yet burned',
			arbiter: 'Answers a defender’s call when they are attacked in your glade'
		}[w.character];
		if (id === 'scorch')
			out.push(
				k.direct(
					id,
					CHARACTER[w.character].special,
					'torch',
					ofType(legal, 'scorch')[0],
					day ? need : 'In your Day',
					'spark'
				)
			);
		else if (id) out.push(add(id, CHARACTER[w.character].special, 'torch', has(id), need, 'spark'));
	}
	if (pub.seats >= 4 && w.coalition === null)
		out.push(
			add(
				'coalition',
				'Coalition',
				'dominance',
				has('coalition'),
				`Needs ${RULES.dominancePoints} points and a dominance card`,
				'users'
			)
		);
	return inStep('day', out);
}
