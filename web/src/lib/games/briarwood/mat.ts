/**
 * A seat's mat at a Briarwood table, from the public view: score toward 30, hand size against the
 * limit, and the faction's own counts (the Marquise's buildings, timber and warriors; the Eyrie's
 * eyries, warriors and lord; the Alliance's supporters, unrest, dens and captains). Every number comes from the view and the engine's tables.
 */
import type { Glyph, Mat, MatStat } from '#lib/design/table/mat.js';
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

/** One-stroke pictures for the stats, on a 24 grid (the board's are in `Board.svelte`). */
export const GLYPHS = {
	warrior: {
		viewBox: '0 0 24 24',
		d: 'M12 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 21c0-5 2.5-9 6-9s6 4 6 9z'
	},
	timber: { viewBox: '0 0 24 24', d: 'M3 9h15a3 3 0 0 1 0 6H3a3 3 0 0 1 0-6zM18 9a3 3 0 0 0 0 6' },
	mill: {
		viewBox: '0 0 24 24',
		d: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'
	},
	workshop: { viewBox: '0 0 24 24', d: 'M4 20l9-9M11 5l4-2 6 6-2 4-3-1-5 5-4-4 5-5z' },
	lodge: { viewBox: '0 0 24 24', d: 'M3 12l9-8 9 8M6 10v10h12V10M10 20v-5h4v5' },
	eyrie: { viewBox: '0 0 24 24', d: 'M5 20c2-6 6-9 11-9l4-5-6 2c-6 0-9 5-9 12zM16 11l-2 9' },
	coin: {
		viewBox: '0 0 24 24',
		d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v10M9 10h5a2 2 0 0 1 0 4H9'
	},
	draw: { viewBox: '0 0 24 24', d: 'M6 3h9l4 4v14H6zM15 3v4h4M9 13h7M12 10v7' },
	supporter: { viewBox: '0 0 24 24', d: 'M5 7h10v14H5zM9 7V3h10v14h-4' },
	garden: {
		viewBox: '0 0 24 24',
		d: 'M12 21V11M12 11c-5 0-7-3-7-7 5 0 7 3 7 7zM12 14c5 0 7-3 7-7-5 0-7 3-7 7zM6 21h12'
	},
	trade: { viewBox: '0 0 24 24', d: 'M3 17l4-6 4 4 4-8 6 10zM3 21h18' },
	citadel: { viewBox: '0 0 24 24', d: 'M4 21V8l3 2 2-4 3 3 3-3 2 4 3-2v13zM10 21v-5h4v5' },
	market: {
		viewBox: '0 0 24 24',
		d: 'M3 9l2-5h14l2 5zM3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v9h14v-9M10 21v-5h4v5'
	},
	tunnel: {
		viewBox: '0 0 24 24',
		d: 'M3 20c0-9 4-14 9-14s9 5 9 14M8 20c0-5 1.5-8 4-8s4 3 4 8M2 20h20'
	},
	plot: {
		viewBox: '0 0 24 24',
		d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 9c0-2 6-2 6 0 0 2-3 2-3 4M12 16.5v.5'
	},
	den: { viewBox: '0 0 24 24', d: 'M3 19c0-6 4-11 9-11s9 5 9 11zM9 19c0-2 1.5-4 3-4s3 2 3 4' },
	unrest: {
		viewBox: '0 0 24 24',
		d: 'M12 3c1 4 6 5 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6 2 1 2 3 2 3s2-3 2-8z'
	},
	item: { viewBox: '0 0 24 24', d: 'M9 3h6l-2 5h-2zM11 8c-5 3-7 6-7 9s3 4 8 4 8-1 8-4-2-6-7-9' },
	boots: { viewBox: '0 0 24 24', d: 'M8 3h7v10l5 3v4H5v-5l3-2z' },
	sword: { viewBox: '0 0 24 24', d: 'M20 4l-2 6-8 8-4-4 8-8zM8 16l-4 4' },
	captain: {
		viewBox: '0 0 24 24',
		d: 'M12 3l2.5 5.5 6 .7-4.5 4 1.2 6-5.2-3-5.2 3 1.2-6-4.5-4 6-.7z'
	}
} satisfies Record<string, Glyph>;

const stat = (
	id: string,
	label: string,
	value: number | string,
	glyph: keyof typeof GLYPHS,
	more: Partial<MatStat> = {}
): MatStat => ({ id, label, value, glyph: GLYPHS[glyph], ...more });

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
			stat('draws', 'Cards drawn at Dusk', duskDraws(s.built[2], RULES.lodgeDraws), 'draw')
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
			stat('draws', 'Cards drawn at Dusk', duskDraws(c.eyries, RULES.eyrieDraws), 'draw')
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
			stat('draws', 'Cards drawn at Dusk', 1 + dens, 'draw')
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
			stat('lost', 'Lost Souls', c.lostSouls.length, 'draw', {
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
			stat('draws', 'Cards drawn at Dusk', 1 + track(w.items, 'coins'), 'draw')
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
		goal: p.dominance !== null ? undefined : RULES.winPoints,
		scoreLabel: p.dominance !== null ? 'no points' : undefined,
		scoreNote:
			w && w.coalition !== null
				? 'In a coalition: no more points; it wins if its partner does.'
				: p.dominance !== null
					? 'Playing a dominance card: no more points; it wins by ruling the glades it names.'
					: `First to ${RULES.winPoints} points wins at once.${p.faction ? ` Plays the ${FACTION_SHORT[p.faction]}.` : ''}`,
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
