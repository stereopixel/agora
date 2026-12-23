/**
 * A seat's mat at a Briarwood table, from the public view: score toward 30, hand size against the
 * limit, and the faction's own counts (the Marquise's buildings, timber and warriors; the Eyrie's
 * eyries, warriors and lord; the Alliance's supporters, unrest, dens and captains). Every number comes from the view and the engine's tables.
 */
import type { Mat, MatStat } from '#lib/design/table/mat.js';
import type { PublicView } from '#lib/engine/briarwood.js';
import {
	DENS,
	FACTION_SHORT,
	CHARACTER,
	ITEM_NAME,
	LORD_NAME,
	RULES,
	SUIT_NAME,
	SUPPORTERS,
	UNREST,
	WARRIORS,
	cardOf,
	duskDraws,
	isWanderer,
	vagabondFor
} from './data.js';
import { pack, track } from './model.js';
import { badgeHelp } from './explain.js';
import { glyphOf, type BwSymbol } from './symbols.js';

const stat = (
	id: string,
	label: string,
	value: number | string,
	glyph: BwSymbol,
	more: Partial<MatStat> = {}
): MatStat => ({ id, label, value, glyph: glyphOf(glyph), ...more });

export function matFor(pub: PublicView, seat: number): Mat {
	const p = pub.players[seat];
	const stats: MatStat[] = [];
	const badges: string[] = [];
	if (p.faction === 'marquise' && pub.marquise) {
		const s = pub.marquise;
		const timber = pub.glades.reduce(
			(a, g) => a + g.tokens.filter((t) => t === 'timber').length,
			0
		);
		stats.push(
			stat('warriors', 'Warriors in supply', s.warriors, 'warrior', {
				max: WARRIORS.marquise,
				explain: 'Warriors not yet on the board. Recruit places one at each lodge.'
			}),
			stat('timber', 'Timber on the board', timber, 'timber', {
				explain: 'Mills make one timber each at Dawn; building costs timber from glades you rule.'
			})
		);
		(['mill', 'workshop', 'lodge'] as const).forEach((w, k) => {
			const built = s.built[k];
			const next = built < 6 ? RULES.worksCost[built] : null;
			stats.push(
				stat(w, `${w[0].toUpperCase()}${w.slice(1)}s built`, built, w, {
					max: 6,
					explain:
						next === null
							? 'All six are built.'
							: `The next costs ${next} timber and scores ${RULES.worksPoints[k][built]}.`
				})
			);
		});
		stats.push(
			stat('draws', 'Cards drawn at Dusk', duskDraws(s.built[2], RULES.lodgeDraws), 'card')
		);
	}
	if (p.faction === 'eyrie' && pub.eyrie) {
		const c = pub.eyrie;
		stats.push(
			stat('warriors', 'Warriors in supply', c.warriors, 'warrior', {
				max: WARRIORS.eyrie,
				explain: 'Warriors not yet on the board. The Edict recruits them at eyries.'
			}),
			stat('eyries', 'Eyries on the board', c.eyries, 'eyrie', {
				max: 7,
				explain: `They score ${c.eyries ? RULES.eyriePoints[c.eyries - 1] : 0} at Dusk.`
			}),
			stat('draws', 'Cards drawn at Dusk', duskDraws(c.eyries, RULES.eyrieDraws), 'card')
		);
		if (c.lord) badges.push(LORD_NAME[c.lord]);
	}
	if (p.faction === 'alliance' && pub.alliance) {
		const r = pub.alliance;
		const dens = DENS - r.dens.length;
		stats.push(
			stat('supporters', 'Supporters', r.supporters, 'supporter', {
				max: dens ? undefined : SUPPORTERS,
				explain: dens
					? 'Face-down cards the Alliance spends; any number while a den is out.'
					: `Face-down cards the Alliance spends; ${SUPPORTERS} at most with no den out.`
			}),
			stat('warriors', 'Warriors in supply', r.warriors, 'warrior', {
				max: WARRIORS.alliance,
				explain: 'Warriors neither on the board nor serving as captains.'
			}),
			stat('unrest', 'Unrest on the board', UNREST - r.unrest, 'unrest', {
				max: UNREST,
				explain: r.unrest
					? `The next costs ${RULES.unrestCost[UNREST - r.unrest]} supporters and scores ${RULES.unrestPoints[UNREST - r.unrest]}.`
					: 'All ten are out.'
			}),
			stat('dens', 'Dens on the board', dens, 'den', {
				max: DENS,
				explain: 'Each den adds a card at Dusk, and lets the supporters grow past five.'
			}),
			stat('captains', 'Captains', r.captains, 'captain', {
				explain: 'One night raid at Dusk for each captain.'
			}),
			stat('draws', 'Cards drawn at Dusk', 1 + dens, 'card')
		);
	}
	if (p.faction === 'cult' && pub.cult) {
		const c = pub.cult;
		const gardens = c.gardens.reduce((a, b) => a + b, 0);
		stats.push(
			stat('warriors', 'Warriors in supply', c.warriors, 'warrior', {
				max: WARRIORS.cult,
				explain: 'Warriors not yet on the board. Recruit and Convert place them.'
			}),
			stat('acolytes', 'Acolytes', c.acolytes, 'supporter', {
				explain:
					'Spent at Dawn for Crusade, Convert and Sanctify in Outcast glades. Lost warriors and Sacrifice add to them.'
			}),
			stat('gardens', 'Gardens on the board', gardens, 'garden', {
				max: 15,
				explain: 'Each rules its glade, and the more of a suit, the more its Score ritual gives.'
			}),
			stat('lost', 'Lost Souls', c.lostSouls.length, 'card', {
				explain:
					'Cards spent or discarded since the last Dawn. Their commonest suit becomes the Outcast.'
			})
		);
		badges.push(
			c.outcast ? `${SUIT_NAME[c.outcast]} ${c.hated ? 'hated' : 'outcast'}` : 'No outcast yet'
		);
	}
	if (p.faction === 'company' && pub.company) {
		const k = pub.company;
		const sum = (b: number[]) => b.reduce((a, x) => a + x, 0);
		stats.push(
			stat('warriors', 'Warriors in supply', k.warriors, 'warrior', {
				max: WARRIORS.company,
				explain: 'Warriors not yet on the board, in Funds or in Payments.'
			}),
			stat('funds', 'Funds', sum(k.funds), 'coin', {
				explain: 'Warriors that pay for deeds. Dividends score one point per two at Dawn.'
			}),
			stat('payments', 'Payments', sum(k.payments), 'warrior', {
				explain: 'What the table paid for services. It all becomes funds at Dawn.'
			}),
			stat('posts', 'Trade posts on the board', 9 - sum(k.posts), 'trade', {
				max: 9,
				explain: 'Each scores 2 when placed, and lets the Company craft with funds of its suit.'
			})
		);
	}
	if (p.faction === 'duchy' && pub.duchy) {
		const d = pub.duchy;
		const on = (b: string) =>
			pub.glades.reduce((a, g) => a + g.buildings.filter((x) => x === b).length, 0);
		stats.push(
			stat('warriors', 'Warriors in supply', d.warriors, 'warrior', {
				max: WARRIORS.duchy,
				explain: 'Warriors not yet on the board or in the Burrow.'
			}),
			stat('swayed', 'Ministers swayed', d.swayed.length, 'captain', {
				max: 9,
				explain: 'Each acts once in Parliament. A lost building sends the highest one home.'
			}),
			stat('citadels', 'Citadels on the board', on('citadel'), 'citadel', {
				max: 3,
				explain: 'Each shows warrior icons for Dawn, and the Earl of Stone scores per citadel.'
			}),
			stat('markets', 'Markets on the board', on('market'), 'market', {
				max: 3,
				explain: 'Each draws a card at Dusk, and the Baron of Dirt scores per market.'
			}),
			stat('tunnels', 'Tunnels on the board', 3 - d.tunnels, 'tunnel', {
				max: 3,
				explain: 'Each links its glade to the Burrow.'
			})
		);
	}
	if (p.faction === 'corvid' && pub.corvid) {
		const c = pub.corvid;
		const onMap = pub.glades.filter((g) => g.tokens.includes('plot')).length;
		stats.push(
			stat('warriors', 'Warriors in supply', c.warriors, 'warrior', {
				max: WARRIORS.corvid,
				explain: 'Warriors not yet on the board. A plot costs warriors to place.'
			}),
			stat('plots', 'Plots on the board', onMap, 'plot', {
				max: 8,
				explain: `${pub.plotSupply} are still in supply. Each flip scores a point per face-up plot.`
			})
		);
	}
	const w = isWanderer(p.faction) ? vagabondFor(pub, p.faction) : null;
	if (w) {
		const ready = (k?: string) =>
			w.items.filter((i) => i.up && !i.damaged && (!k || i.item === k)).length;
		const { held, limit } = pack(w.items);
		stats.push(
			stat('items', 'Ready items', ready(), 'item', {
				max: w.items.length,
				explain: `${w.items.filter((i) => i.damaged).length} damaged. The pack holds ${held} of ${limit}.`
			}),
			stat('boots', 'Ready boots', ready('boots'), 'boots', {
				explain: 'A move costs one, and one more into ground held by a hostile faction.'
			}),
			stat(
				'swords',
				'Undamaged swords',
				w.items.filter((i) => i.item === 'sword' && !i.damaged).length,
				'sword',
				{ explain: 'The most rolled hits it can deal in battle.' }
			),
			stat('draws', 'Cards drawn at Dusk', 1 + track(w.items, 'coins'), 'card')
		);
		if (w.character) badges.push(CHARACTER[w.character].name);
		if (w.coalition !== null) badges.push('In a coalition');
	}
	if (p.dominance !== null && !(w && w.coalition !== null))
		badges.push(cardOf(p.dominance)?.name ?? 'Dominance');
	for (const a of p.area) {
		const d = a.face !== null ? cardOf(a.face) : undefined;
		if (d && d.kind.type === 'persistent') badges.push(d.name);
	}
	// Two of an item make one badge: badges are keyed by their words.
	for (const it of new Set(p.crafted)) {
		const n = p.crafted.filter((x) => x === it).length;
		badges.push(n > 1 ? `${ITEM_NAME[it]} ×${n}` : ITEM_NAME[it]);
	}
	return {
		seat,
		score: p.dominance !== null ? (w && w.coalition !== null ? 'coalition' : 'dominance') : p.score,
		goal: p.dominance !== null ? undefined : (pub.winPoints ?? RULES.winPoints),
		scoreLabel: p.dominance !== null ? 'no points' : undefined,
		scoreNote:
			w && w.coalition !== null
				? 'In a coalition: no more points; it wins if its partner does.'
				: p.dominance !== null
					? 'Playing a dominance card: no more points; it wins by ruling the glades it names.'
					: `First to ${pub.winPoints ?? RULES.winPoints} points wins at once.${p.faction ? ` Plays the ${FACTION_SHORT[p.faction]}.` : ''}`,
		piles: [
			{
				id: 'hand',
				count: pub.players[seat].hand,
				label: 'cards',
				tone: 'back',
				limit: RULES.handLimit,
				overNote: 'you discard down to five at Dusk'
			}
		],
		stats,
		badges,
		badgeTips: Object.fromEntries(badges.map((b) => [b, badgeHelp(b)]))
	};
}
