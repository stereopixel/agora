/**
 * What the Play page of Emberholm's rulebook (`Reference.svelte`) lists, for the expansions on: the
 * turn's three steps, what scores and what each piece costs. Numbers come from the engine's tables;
 * each item names the painted picture the page shows beside it.
 */
import { COSTS, type Counts } from '#lib/engine/emberholm.js';
import { ASH_COSTS } from '#lib/engine/ashfleet.js';
import {
	RAID_COST,
	SCENARIO_RULES,
	SHIP_COST,
	STAGE_COST,
	STAGES,
	type Goal,
	type Scenario
} from '#lib/engine/tidewild.js';

/** A Points card's picture: a hex with pieces on it, a seat piece, a plain part or a card. */
export type Pic =
	| 'settlement'
	| 'city'
	| 'road'
	| 'metro'
	| 'shield'
	| 'factor'
	| 'knight'
	| 'relic'
	| 'landfall'
	| Goal;
interface PointItem {
	name: string;
	value: string;
	per: string;
	pic: Pic;
}
interface BuildItem {
	name: string;
	cost: Counts;
	note: string;
}

export const STEPS = [
	['Roll', 'Every hex with the number pays each settlement on it 1 card, each city 2.'],
	[
		'Trade and build',
		'What you can pay for is lit in Build: press it to see where it can go. Trade with players or the bank, and play one development card.'
	],
	['End turn', 'Play passes to the left. Every offer ends with the turn.']
];
export const ASH_STEPS = [
	[
		'Roll three dice',
		'The event die first: a ship moves the fleet, a gate draws progress cards. Then production.'
	],
	[
		'Build, trade, improve',
		'Build, trade, raise and use guards, improve your cities and play progress cards.'
	],
	['End turn', 'Play passes to the left. Every offer ends with the turn.']
];

const BASE_POINTS: PointItem[] = [
	{ name: 'Settlement', value: '1', per: 'each', pic: 'settlement' },
	{ name: 'City', value: '2', per: 'each', pic: 'city' }
];
const GOAL_POINT: Record<Goal, PointItem> = {
	weavers: { name: 'Cloth', value: '1', per: 'every 2 from the looms', pic: 'weavers' },
	kin: { name: 'Kin', value: '1', per: 'each brought home', pic: 'kin' },
	works: { name: 'Great Works', value: '1', per: `each stage; all ${STAGES}: +2`, pic: 'works' },
	keeps: { name: 'Keep', value: '2', per: 'each one taken', pic: 'keeps' }
};

/** What scores, with Ashfleet (`ash`) and Tidewild's scenario (`tide`) as they are on. */
export function pointsFor(ash: boolean, tide: Scenario | null): PointItem[] {
	const route = tide ? 'Longest route' : 'Longest road';
	const runs = tide ? 'roads and ships, 5+' : 'an unbroken run of 5+';
	const out = [...BASE_POINTS];
	if (ash) out.push({ name: 'Metropolis', value: '+2', per: 'first to level 4', pic: 'metro' });
	out.push({ name: route, value: '2', per: runs, pic: 'road' });
	if (ash)
		out.push(
			{ name: 'Shield', value: '1', per: 'strongest when the island holds', pic: 'shield' },
			{ name: 'Factor', value: '1', per: 'while you hold it', pic: 'factor' }
		);
	else
		out.push(
			{ name: 'Strongest watch', value: '2', per: '3+ knights played', pic: 'knight' },
			{ name: 'Relic', value: '1', per: 'a card, kept hidden', pic: 'relic' }
		);
	if (tide) {
		const r = SCENARIO_RULES[tide];
		out.push({
			name: 'Landfall',
			value: String(r.landfall),
			per: 'first settlement on each new island',
			pic: 'landfall'
		});
		if (r.goal) out.push(GOAL_POINT[r.goal]);
	}
	return out;
}

/** What each piece costs, with the expansions on. */
export function buildsFor(ash: boolean, tide: Scenario | null): BuildItem[] {
	const out: BuildItem[] = [{ name: 'Road', cost: COSTS.road, note: 'from your road or building' }];
	if (tide) out.push({ name: 'Ship', cost: SHIP_COST, note: 'on a sea side your route reaches' });
	out.push(
		{ name: 'Settlement', cost: COSTS.settlement, note: 'no building next to it' },
		{ name: 'City', cost: COSTS.city, note: 'replaces a settlement' }
	);
	if (ash)
		out.push(
			{ name: 'Palisade', cost: ASH_COSTS.palisade, note: 'under a city: hand limit +2' },
			{ name: 'Militia', cost: ASH_COSTS.guard, note: 'on a corner your road reaches' },
			{ name: 'Promotion', cost: ASH_COSTS.promote, note: 'a guard one rank up' },
			{ name: 'Activation', cost: ASH_COSTS.activate, note: 'stands a guard up' }
		);
	else out.push({ name: 'Development card', cost: COSTS.card, note: 'drawn at random' });
	const goal = tide ? SCENARIO_RULES[tide].goal : null;
	if (goal === 'works')
		out.push({ name: 'Works stage', cost: STAGE_COST, note: 'with a building beside the works' });
	if (goal === 'keeps')
		out.push({ name: 'Raid', cost: RAID_COST, note: 'a keep beside your ship, once a turn' });
	return out;
}
