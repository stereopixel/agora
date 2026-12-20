/**
 * A seat's mat at a Driftwake table, from the public view: Prestige toward 10 (or the solo score),
 * the hand against its limit and the objectives held face down, then Credits, the deck, ship parts,
 * crew and claimed objectives. Every number comes from the view and the engine's tables.
 */
import type { Glyph, Mat, MatPoints, MatStat } from '#lib/design/table/mat.js';
import type { PublicView } from '#lib/engine/driftwake.js';
import { RULES, shipPartDef } from './data.js';
import { MISSION_LEADER_HELP } from './explain.js';
import { paint } from './paint.js';

/** One-stroke pictures for the stats, on a 24 grid. */
export const GLYPHS = {
	credits: {
		viewBox: '0 0 24 24',
		d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.5 9c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6v1.5M12 16.5V18'
	},
	deck: { viewBox: '0 0 24 24', d: 'M7 4h10v14H7zM4 7v14h10' },
	shipPart: {
		viewBox: '0 0 24 24',
		d: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3'
	},
	crew: {
		viewBox: '0 0 24 24',
		d: 'M12 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5 20c0-4 3-7 7-7s7 3 7 7'
	},
	objective: {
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

/** D13.5: the solo score, and where it comes from. */
export function soloPoints(pub: PublicView, seat: number): MatPoints[] {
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
		stat('deck', 'Cards in deck', deck, 'deck', {
			pic: paint.deck(),
			explain: `${p.draw} to draw, ${p.discard.length} discarded. Thrusters draw; an empty draw pile is the discard pile shuffled.`
		}),
		stat('shipParts', 'Ship Parts installed', p.shipParts.length, 'shipPart', {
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
