/**
 * Short explanations for Emberholm's "what is this?" tips (`design/Tip.svelte`): the fleet, the
 * city tracks, guards, where a corner is. Condensed from the rules pages (`HowToPlay.svelte`,
 * `ashfleet/HowToPlay.svelte`, `ASHFLEET.md`), with every number from the engine's tables and the
 * live view, so they never go stale.
 */
import { TERRAIN_NAMES, mapOf, MAPS, type PublicView } from '#lib/engine/emberholm.js';
import {
	ABILITY,
	MAX_LEVEL,
	RANK_NAMES,
	TRACK_GOOD,
	TRACK_NAMES,
	type AshView,
	type Track
} from '#lib/engine/ashfleet.js';
import { GOOD_NAMES } from '#lib/engine/emberholm.js';

/** The fleet's approach and landing (A6), with this table's numbers. */
export function fleetText(v: AshView): string {
	const left = Math.max(0, v.fleetSteps - v.fleet);
	const verdict =
		v.fleetStrength > v.island
			? `Right now the fleet would win ${v.fleetStrength}–${v.island}: the players with the least guard strength would each lose a city.`
			: `Right now the island would hold ${v.island}–${v.fleetStrength}: the strongest guard owner would take a Shield (1 point).`;
	return (
		`The raiders' ship moves a step each time the event die shows a ship; ${left === 0 ? 'it lands now' : `${left} more ${left === 1 ? 'step' : 'steps'} and it lands`}. ` +
		`The fleet is as strong as the cities on the island (${v.fleetStrength}); the island is as strong as every active guard together (${v.island}). ` +
		`${verdict} Then every guard stands down and the ship sails home. Activate guards before it lands.`
	);
}

/** One improvement track (A3): cost, the cards it draws, its ability, the metropolis. */
export function trackText(t: Track, level: number): string {
	const draws = level === 0 ? 'none yet' : level >= 5 ? '1–6' : `1–${level + 1}`;
	return (
		`${TRACK_NAMES[t]}: level ${level} of ${MAX_LEVEL}. Level n costs n ${GOOD_NAMES[TRACK_GOOD[t]].toLowerCase()} (cities make it) and needs a city. ` +
		`When the event die shows this track, you draw a progress card if the red die is ${draws === 'none yet' ? 'in your range (none yet: improve first)' : draws}. ` +
		`Level 3: ${ABILITY[t].name}, ${ABILITY[t].text.charAt(0).toLowerCase()}${ABILITY[t].text.slice(1)} ` +
		`First to level 4 puts the metropolis on a city: +2 points, and the fleet can't take it.`
	);
}

/** What reaching `level` of a track gives, for the moment it happens. */
export function levelGives(t: Track, level: number): string {
	const draw = `Its gate draws you a progress card on a red die of 1–${Math.min(6, level + 1)}.`;
	if (level === 3) return `${ABILITY[t].name}: ${ABILITY[t].text}`;
	if (level === 4) return `First to level 4 gets the metropolis: 2 points. ${draw}`;
	if (level === 5) return `The top level: only level 5 can take the metropolis. ${draw}`;
	return draw;
}

/** What guards are for (A5): strength, idle and active, what an active one does. */
export const GUARDS_TEXT =
	'Guards defend the island against the fleet and block corners: nobody builds there and rivals’ roads don’t pass. ' +
	'Militia count 1, veterans 2, champions 3 (two of each). Only active guards count when the fleet lands; activating costs a grain, and a guard activated this turn acts from your next. ' +
	'An active guard can move along your roads, push a weaker rival guard away, or chase the robber from a hex beside it; acting makes it idle again.';

/** A guard in a phrase: "Active veteran". */
export function guardName(rank: number, active: boolean): string {
	return `${active ? 'Active' : 'Idle'} ${RANK_NAMES[rank].toLowerCase()}`;
}

/** Where corner `c` is, by its land hexes: "by the hill 6 and Forest 3". */
export function cornerPlace(pub: PublicView, c: number): string {
	const map = MAPS[mapOf(pub)];
	const hexes = map.corners[c].hexes.filter((h) => {
		const t = pub.terrain[h];
		return t && t !== 'sea';
	});
	if (!hexes.length) return 'on the coast';
	const names = hexes.map((h) => {
		const t = pub.terrain[h];
		const tok = pub.tokens[h];
		return `${t ? TERRAIN_NAMES[t] : 'land'}${tok ? ` ${tok}` : ''}`;
	});
	return `by the ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}`;
}
