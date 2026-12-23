/**
 * A seat's mat at a Driftwake table, from the public view: Prestige toward 10 (or the solo score),
 * the hand against its limit and the objectives held face down, then Credits, the deck, ship parts,
 * crew and claimed objectives. Every number comes from the view and the engine's tables.
 */
import type { SeatStat } from '#lib/design/table/YourCard.svelte';
import type { Mat, MatPoints, MatStat } from '#lib/design/table/mat.js';
import type { PublicView } from '#lib/engine/driftwake.js';
import { RULES, shipPartDef } from './data.js';
import { MISSION_LEADER_HELP } from './explain.js';
import { paint } from './paint.js';
import { DW } from './symbols.js';

const stat = (
	id: string,
	label: string,
	value: number | string,
	glyph: keyof typeof DW.of,
	more: Partial<MatStat> = {}
): MatStat => ({ id, label, value, glyph: DW.of[glyph].glyph, ...more });

/** D13.5: the solo score, and where it comes from. */
function soloPoints(pub: PublicView, seat: number): MatPoints[] {
	const p = pub.players[seat];
	return [
		{ label: 'Prestige ×10', points: p.prestige * 10 },
		{ label: 'Credits', points: p.credits },
		{ label: 'Ship Parts and crew', points: p.netWorth - p.credits }
	];
}

export function matFor(pub: PublicView, seat: number): Mat {
	const p = pub.players[seat];
	const deck = p.kinds.reduce((a, b) => a + b, 0) + p.crew.length;
	const solo = pub.mode === 'solo';
	const points = solo ? soloPoints(pub, seat) : undefined;
	const stats: MatStat[] = [
		stat('credits', 'Credits', p.credits, 'credits', {
			pic: paint.credits(),
			explain:
				'Pays for ship parts, crew, a contract swap and hired hands. Counts toward net worth.'
		}),
		stat('deck', 'Cards in deck', deck, 'card', {
			explain: `${p.draw} to draw, ${p.discard.length} discarded. Thrusters draw; an empty draw pile is the discard pile shuffled.`
		}),
		stat('shipParts', 'Ship Parts installed', p.shipParts.length, 'part', {
			max: RULES.sockets,
			explain: p.shipParts.length
				? p.shipParts.map((m) => shipPartDef(m).name).join(', ')
				: 'None yet. A fifth replaces one.'
		}),
		stat('crew', 'Crew hired', p.crew.length, 'crew', {
			explain: p.crew.length
				? p.crew.map((c) => RULES.crew[c].name).join(', ')
				: 'Crew cards go into the deck; each plays as 1 Crew plus its ability.'
		}),
		stat('claimed', 'Objectives claimed', p.claimed.length, 'objective', {
			pic: paint.objective(),
			explain: p.claimed.length
				? p.claimed.map((a) => RULES.objectives[a].name).join(', ')
				: 'Claim one the turn you meet it, for Prestige at the end of the turn.'
		})
	];
	const badges: string[] = [];
	if (pub.missionLeader === seat && pub.phase !== 'over') badges.push('Mission Leader');
	return {
		seat,
		score: solo ? points!.reduce((a, b) => a + b.points, 0) : p.prestige,
		goal: solo ? undefined : RULES.winPrestige,
		scoreLabel: solo ? 'score' : undefined,
		points,
		scoreNote: solo
			? `Ten rounds alone: Prestige ×10, plus Credits and what your ship parts and crew cost.`
			: `First to ${RULES.winPrestige} Prestige at the end of a turn; ties go to net worth (Credits, ship parts and crew).`,
		piles: [
			{ id: 'hand', count: p.hand, label: 'cards in hand', pic: paint.cardBack(), tone: 'back' },
			{
				id: 'objectives',
				count: p.objectives,
				label: 'objectives',
				pic: paint.objective(),
				tone: 'alt'
			}
		],
		stats,
		badges,
		badgeTips: { 'Mission Leader': MISSION_LEADER_HELP }
	};
}

/** Another player's card: their ship parts and crew are drawn on it, so it counts the rest. */
export function rivalMat(pub: PublicView, seat: number, full = true): Mat {
	const p = pub.players[seat];
	const mat = matFor(pub, seat);
	return {
		...mat,
		stats: [
			...mat.stats.filter((s) => s.id === 'credits'),
			stat('hand', p.hand === 1 ? 'Card in hand' : 'Cards in hand', p.hand, 'card', {
				pic: paint.cardBack()
			}),
			// a phone's small card has room for the two that change every turn
			...(full ? mat.stats.filter((s) => ['deck', 'crew', 'claimed'].includes(s.id)) : [])
		]
	};
}

/** Your card's numbers: what the hand and ship beside it don't show. */
export function myStats(pub: PublicView, seat: number): SeatStat[] {
	const p = pub.players[seat];
	return [
		{
			id: 'credits',
			value: p.credits,
			label: p.credits === 1 ? 'Credit' : 'Credits',
			pic: paint.credits(),
			glyph: DW.of.credits.glyph,
			tip: 'Pays for ship parts, crew, swaps and hired hands. Counts toward net worth.'
		},
		{
			id: 'draw',
			value: p.draw,
			label: 'to draw',
			pic: paint.cardBack(),
			glyph: DW.of.card.glyph,
			tip: `${p.discard.length} discarded. An empty draw pile is the discards shuffled.`
		}
	];
}
