/**
 * Each player's mat at an Emberholm table, from the public view (and your own private view for
 * your mat): score, the cards held face down, pieces built out of the supply, and honours. The
 * expansions add theirs: Ashfleet's progress cards, guards, track levels and Shields; Tidewild's
 * ships, landfall and the goal's tally.
 */
import type { Glyph, Mat, MatPoints, MatStat } from '#lib/design/table/mat.js';
import {
	HAND_LIMIT,
	PIECES,
	WIN_POINTS,
	type PrivateView,
	type PublicView
} from '#lib/engine/emberholm.js';
import { ASH_WIN_POINTS, HELD_LIMIT, TRACK_NAMES } from '#lib/engine/ashfleet.js';
import { GOAL_WORDS, SHIPS, goalPoints } from '#lib/engine/tidewild.js';
import { artRoot } from '#lib/skins/art.js';
import { DEV_ICONS, GOAL_ICONS, SHIP, CITY, TRACK_ICONS, SETTLEMENT } from './art.js';
import { paint } from './paint.js';

const piece = (d: string, r: number): Glyph => ({
	d,
	viewBox: `${-r} ${-r} ${2 * r} ${2 * r}`,
	fill: true
});
const line = (d: string): Glyph => ({ d, viewBox: '0 0 24 24' });
/** A road: a short bar, filled in the seat's colour. */
const ROAD: Glyph = { d: 'M2 15 20 6l2 3.5L4 18.5z', viewBox: '0 0 24 24', fill: true };
const TRACKS = ['trade', 'politics', 'science'] as const;

/** Points needed to win at this table. */
export function goalOf(pub: PublicView): number {
	return (
		pub.tidewild?.winPoints ?? (pub.expansions.includes('ashfleet') ? ASH_WIN_POINTS : WIN_POINTS)
	);
}

/** A hand over this many cards loses half on a 7 (Ashfleet: each player's own, A6). */
export function handLimitOf(pub: PublicView, seat: number): number {
	return pub.ashfleet?.players[seat].handLimit ?? HAND_LIMIT;
}

/**
 * Where seat `seat`'s points come from, in a fixed order with every source listed (zeros too, so
 * players learn what scores). Public sources only, plus, with your private view, the relics only
 * you can see; at the end, the final count's relics. The rows add up to the mat's score.
 */
export function pointsOf(
	pub: PublicView,
	seat: number,
	priv: PrivateView | null = null
): MatPoints[] {
	const p = pub.players[seat];
	const ash = pub.ashfleet ?? null;
	const tide = pub.tidewild ?? null;
	const rows: MatPoints[] = [
		{ label: 'Settlements', points: p.settlements },
		{ label: 'Cities', points: p.cities * 2 },
		{ label: tide ? 'Longest route' : 'Longest road', points: pub.longest === seat ? 2 : 0 }
	];
	if (tide) rows.push({ label: 'Landfall', points: tide.landfall[seat] });
	const goal = tide?.goal;
	if (goal)
		rows.push({
			label: GOAL_WORDS[goal.goal].label,
			points: goalPoints(goal.goal, goal.tally[seat])
		});
	if (ash) {
		const owner = (c: number | null) => (c === null ? null : (pub.buildings[c]?.owner ?? null));
		rows.push(
			{
				label: 'Metropolises',
				points: 2 * ash.metropolises.filter((c) => owner(c) === seat).length
			},
			{ label: 'Shields', points: ash.players[seat].shields },
			{ label: 'Point cards', points: ash.players[seat].shown.length },
			{ label: 'Factor', points: ash.factor?.[0] === seat ? 1 : 0 }
		);
	} else rows.push({ label: 'Strongest watch', points: pub.largest === seat ? 2 : 0 });
	// what the public can't see: relics (and anything the rows above don't name)
	const total = pub.finalPoints?.[seat] ?? (priv ? priv.points : p.points);
	const rest = total - rows.reduce((a, r) => a + r.points, 0);
	if (rest || (!ash && (priv || pub.finalPoints)))
		rows.push({
			label: priv && !pub.finalPoints ? 'Relics (only you see)' : 'Relics',
			points: rest
		});
	return rows;
}

/**
 * Seat `seat`'s mat. Pass your private view for your own seat: your score then counts the relics
 * only you know about (`hidden`).
 */
export function matFor(pub: PublicView, seat: number, priv: PrivateView | null = null): Mat {
	const p = pub.players[seat];
	const ash = pub.ashfleet ?? null;
	const tide = pub.tidewild ?? null;
	const visible = p.points;
	const score = pub.finalPoints?.[seat] ?? (priv ? priv.points : visible);
	const hidden = priv && !pub.finalPoints ? priv.points - visible : 0;

	const stats: MatStat[] = [
		{
			id: 'settlement',
			label: `Settlements: ${p.settlements} of ${PIECES.settlement} built`,
			value: p.settlements,
			max: PIECES.settlement,
			glyph: piece(SETTLEMENT, 0.3)
		},
		{
			id: 'city',
			label: `Cities: ${p.cities} of ${PIECES.city} built`,
			value: p.cities,
			max: PIECES.city,
			glyph: piece(CITY, 0.36)
		},
		{
			id: 'road',
			label: `${tide ? 'Longest route' : 'Longest road'}: ${p.roadLen}`,
			value: p.roadLen,
			glyph: ROAD
		}
	];
	if (tide)
		stats.push({
			id: 'ships',
			label: `Ships: ${SHIPS - tide.shipsLeft[seat]} of ${SHIPS} at sea`,
			value: SHIPS - tide.shipsLeft[seat],
			glyph: line(SHIP)
		});
	if (ash) {
		const a = ash.players[seat];
		stats.push({
			id: 'guards',
			label: `Guard strength ${a.strength}`,
			value: a.strength,
			icon: 'shield'
		});
		TRACKS.forEach((t, i) =>
			stats.push({
				id: t,
				label: `${TRACK_NAMES[t]} level ${a.levels[i]}`,
				value: a.levels[i],
				glyph: line(TRACK_ICONS[t])
			})
		);
		if (a.shields)
			stats.push({ id: 'shields', label: `${a.shields} Shields`, value: a.shields, icon: 'star' });
	} else
		stats.push({
			id: 'knights',
			label: `${p.knights} ${p.knights === 1 ? 'knight' : 'knights'} played`,
			value: p.knights,
			glyph: line(DEV_ICONS.knight)
		});
	const goal = tide?.goal;
	if (goal) {
		const n = goal.tally[seat];
		stats.push({
			id: 'goal',
			label: `${GOAL_WORDS[goal.goal].label}: ${GOAL_WORDS[goal.goal].tally(n)}`,
			value: n,
			glyph: piece(GOAL_ICONS[goal.goal], 0.22)
		});
	}
	if (tide?.landfall[seat])
		stats.push({
			id: 'landfall',
			label: `Landfall: ${tide.landfall[seat]} points`,
			value: `+${tide.landfall[seat]}`,
			icon: 'star'
		});

	const badges: string[] = [];
	if (pub.longest === seat) badges.push(`${tide ? 'Longest route' : 'Longest road'} +2`);
	if (pub.largest === seat && !ash) badges.push('Strongest watch +2');
	if (ash?.factor?.[0] === seat) badges.push('Factor +1');

	const root = artRoot('emberholm');
	return {
		seat,
		score,
		goal: goalOf(pub),
		hidden: hidden > 0 ? hidden : undefined,
		points: pointsOf(pub, seat, priv),
		scoreNote: `First to ${goalOf(pub)} points on their own turn wins.`,
		piles: [
			{
				id: 'cards',
				count: p.cards,
				label: 'resource cards',
				pic: paint.card(root, 'back-resource'),
				tone: 'back',
				limit: handLimitOf(pub, seat),
				overNote: 'a 7 makes you discard half'
			},
			ash
				? {
						id: 'progress',
						count: ash.players[seat].held,
						label: 'progress cards',
						pic: paint.card(root, 'back-trade'),
						tone: 'alt',
						limit: HELD_LIMIT,
						overNote: `discard down to ${HELD_LIMIT}`
					}
				: {
						id: 'devs',
						count: p.devs,
						label: 'development cards',
						pic: paint.card(root, 'back'),
						tone: 'alt'
					}
		],
		stats,
		badges
	};
}
