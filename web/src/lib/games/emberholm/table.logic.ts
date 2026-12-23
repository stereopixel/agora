/** Pure parts of the Emberholm table: the log's lines, the final breakdown, wording and costs. */
import {
	DEV_NAMES,
	GOODS,
	GOOD_NAMES,
	RESOURCES,
	TERRAIN_NAMES,
	countsText,
	total,
	type Counts,
	type Event,
	type PublicView,
	type Terrain
} from '#lib/engine/emberholm.js';
import { GOAL_WORDS, goalPoints } from '#lib/engine/tidewild.js';
import {
	PROGRESS_NAMES,
	RANK_NAMES,
	TRACK_NAMES,
	eventFace,
	type Ask
} from '#lib/engine/ashfleet.js';
import type { BreakdownRow } from '#lib/screens/Results.svelte';
import { turn, type Status } from '../watch.svelte.js';
import { tideText } from './tidewild/log.js';

/** "a lumber", "an ore". */
export const aGood = (r: number) => `${r === 4 ? 'an' : 'a'} ${GOODS[r]}`;
export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** What the log's lines need to know about the table. */
export interface LogCtx {
	who: (seat: number) => string;
	me: number;
	isAsh: boolean;
	terrain: Terrain[];
	winPoints: number;
	fleetSteps: number;
}

const BUILT: Record<string, string> = {
	road: 'a road',
	settlement: 'a settlement',
	city: 'a city'
};

export function eventText(e: Event, c: LogCtx): string | null {
	const { who, me } = c;
	/** Mid-sentence: "you", not "You". */
	const whom = (s: number) => (s === me ? 'you' : who(s));
	switch (e.type) {
		case 'rolled':
			// A2.2: in Ashfleet the red die opens gates, so it's named.
			return c.isAsh
				? `${who(e.seat)} rolled ${e.dice[0] + e.dice[1]} (red ${e.dice[1]}).`
				: `${who(e.seat)} rolled ${e.dice[0] + e.dice[1]}.`;
		case 'produced':
			return e.gains.map(([s, c]) => `${who(s)} took ${countsText(c)}`).join('; ') + '.';
		case 'shortage':
			return `The bank ran short of ${RESOURCES[e.resource]}: nobody got any.`;
		case 'discarded':
			return `${who(e.seat)} discarded ${countsText(e.cards)}.`;
		case 'robber':
			return `${who(e.seat)} moved the robber to the ${TERRAIN_NAMES[c.terrain[e.hex] ?? 'desert'].toLowerCase()}.`;
		case 'took':
			return e.got
				? `${who(e.seat)} took a hidden card from ${whom(e.from)}.`
				: `${who(e.from)} had nothing to take.`;
		case 'built':
			return `${who(e.seat)} built ${BUILT[e.piece]}.`;
		case 'bought':
			return `${who(e.seat)} bought a development card.`;
		case 'played':
			return `${who(e.seat)} played ${DEV_NAMES[e.dev].toLowerCase()}.`;
		case 'harvest':
			return `${who(e.seat)} took ${countsText(e.took)} from the bank.`;
		case 'cornered':
			return `${who(e.seat)} cornered ${RESOURCES[e.resource]}: ${e.took} handed over.`;
		case 'banked':
			return `${who(e.seat)} gave the bank ${countsText(e.gave)} for ${aGood(e.got)}.`;
		case 'traded':
			return `${who(e.from)} traded ${countsText(e.gave)} to ${whom(e.to)} for ${countsText(e.got)}.`;
		case 'bonus':
			return e.seat === null
				? `Nobody holds the ${e.bonus === 'road' ? 'longest road' : 'strongest watch'} now.`
				: `${who(e.seat)} ${e.seat === me ? 'take' : 'takes'} the ${e.bonus === 'road' ? 'longest road' : 'strongest watch'}.`;
		case 'won':
			return `${who(e.seat)} reached ${c.winPoints} points${e.relics ? ` with ${e.relics} ${e.relics === 1 ? 'relic' : 'relics'}` : ''}.`;
		case 'ash':
			return ashText(e.event, c);
		case 'tide':
			return tideText(e.event, { who, me, terrain: c.terrain });
	}
	return null;
}

function ashText(e: Extract<Event, { type: 'ash' }>['event'], c: LogCtx): string | null {
	const { who, me } = c;
	/** Mid-sentence: "you", not "You". */
	const whom = (s: number) => (s === me ? 'you' : who(s));
	switch (e.type) {
		case 'event': {
			const f = eventFace(e.face);
			return f.ship ? 'A ship on the event die.' : `The ${TRACK_NAMES[f.track]} gate opens.`;
		}
		case 'fleet':
			return e.step >= c.fleetSteps
				? 'The fleet reaches the island!'
				: `The fleet sails closer (${e.step} of ${c.fleetSteps}).`;
		case 'attack':
			return `The fleet lands: ${e.fleet} against ${e.island}. ${e.held ? 'The island holds.' : 'The fleet wins.'}`;
		case 'pillaged':
			return `${who(e.seat)} ${e.seat === me ? 'lose' : 'loses'} a city to the fleet.`;
		case 'shield':
			return `${who(e.seat)} ${e.seat === me ? 'take' : 'takes'} a Shield for defending the island.`;
		case 'drew':
			return `${who(e.seat)} drew a ${TRACK_NAMES[e.track]} card.`;
		case 'point':
			return `${who(e.seat)} drew ${PROGRESS_NAMES[e.kind]}: a point.`;
		case 'used':
			return `${who(e.seat)} played ${PROGRESS_NAMES[e.kind]}.`;
		case 'dropped':
			return `${who(e.seat)} put a progress card back.`;
		case 'improved':
			return `${who(e.seat)} raised ${TRACK_NAMES[e.track]} to level ${e.level}.`;
		case 'metropolis':
			return `${who(e.seat)} ${e.seat === me ? 'hold' : 'holds'} the ${TRACK_NAMES[e.track]} metropolis.`;
		case 'palisade':
			return `${who(e.seat)} built a palisade.`;
		case 'raised':
			return `${who(e.seat)} raised a guard.`;
		case 'promoted':
			return `${who(e.seat)} promoted a guard to ${RANK_NAMES[e.rank].toLowerCase()}.`;
		case 'activated':
			return null;
		case 'moved':
			return `${who(e.seat)} moved a guard.`;
		case 'displaced':
			return `${who(e.seat)} pushed ${e.owner === me ? 'your' : `${who(e.owner)}'s`} guard off its corner.`;
		case 'removed':
			return `${who(e.seat)} gave up a guard.`;
		case 'gave':
			return `${who(e.from)} gave ${whom(e.to)} ${countsText(e.cards)}.`;
		case 'took':
			return `${who(e.seat)} took ${countsText(e.cards)} from the bank.`;
		case 'swapped':
			return 'Two number tokens swapped places.';
		case 'cistern':
			return `${who(e.seat)} took ${GOOD_NAMES[e.good].toLowerCase()} from the cistern.`;
		case 'factor':
			return `${who(e.seat)} ${e.seat === me ? 'hold' : 'holds'} the Factor.`;
	}
	return null;
}

/** Who did an event, if anyone in particular. */
export function actor(e: Event): number | null {
	const x = (e.type === 'ash' || e.type === 'tide' ? e.event : e) as {
		seat?: unknown;
		from?: unknown;
	};
	if (typeof x.seat === 'number') return x.seat;
	if (typeof x.from === 'number') return x.from;
	return null;
}

/** A7: what you are asked in Ashfleet, as your prompt. */
export function askTurn(a: Ask, name: (seat: number) => string): Status {
	switch (a.type) {
		case 'pillage':
			return turn('The fleet won: tap a city to lose');
		case 'defend':
			return turn('The island held: choose a deck to draw from');
		case 'overflow':
			return turn('Over 4 progress cards: put one back');
		case 'cistern':
			return turn('Cistern: take a resource');
		case 'retreat':
			return turn('Your guard was pushed off: tap where it goes');
		case 'surrender':
			return turn(`Turncoat: give up one of your guards to ${name(a.by)}`);
		case 'recruit':
			return turn(`Place your ${RANK_NAMES[a.rank].toLowerCase()}`);
		case 'gift':
			return turn(`Alliance: give ${name(a.by)} cards`);
		case 'halve':
			return turn('Arsonist: discard half your hand');
		case 'owe':
			return turn(`${name(a.by)} calls in cards`);
		case 'inform':
			return turn(`Take one of ${name(a.from)}'s progress cards`);
		case 'broker':
			return turn(`Take cards from ${name(a.from)}'s hand`);
	}
}

/** A7: what the others wait for the asked seat to do. */
export const ASK_WAITING: Record<string, string> = {
	pillage: 'to choose the city they lose',
	defend: 'to choose a deck',
	overflow: 'to put back a progress card',
	cistern: 'to take a resource',
	retreat: 'to move a guard',
	surrender: 'to give up a guard',
	recruit: 'to place a guard',
	gift: 'to hand over cards',
	halve: 'to discard',
	owe: 'to hand over cards',
	inform: 'to take a card',
	broker: 'to take cards'
};

/** What each seat scores, row by row, for the results screen. */
export function breakdownRows(pub: PublicView, seats: number[]): BreakdownRow[] {
	const tide = pub.tidewild ?? null;
	const ash = pub.ashfleet ?? null;
	const fp = pub.finalPoints;
	if (!fp) return [];
	const p = pub.players;
	const rows: BreakdownRow[] = [
		{ label: 'Settlements', points: p.map((x) => x.settlements) },
		{ label: 'Cities', points: p.map((x) => x.cities * 2) },
		{
			label: tide ? 'Longest route' : 'Longest road',
			points: seats.map((s) => (pub.longest === s ? 2 : 0))
		}
	];
	if (tide) rows.push({ label: 'Landfall', points: tide.landfall });
	const goal = tide?.goal;
	if (goal)
		rows.push({
			label: GOAL_WORDS[goal.goal].label,
			points: seats.map((s) => goalPoints(goal.goal, goal.tally[s]))
		});
	if (ash) {
		const owner = (c: number | null) => (c === null ? null : (pub.buildings[c]?.owner ?? null));
		rows.push(
			{
				label: 'Metropolises',
				points: seats.map((s) => 2 * ash.metropolises.filter((c) => owner(c) === s).length)
			},
			{ label: 'Shields', points: seats.map((s) => ash.players[s].shields) },
			{ label: 'Point cards', points: seats.map((s) => ash.players[s].shown.length) },
			{ label: 'Factor', points: seats.map((s) => (ash.factor?.[0] === s ? 1 : 0)) }
		);
		return rows;
	}
	rows.push({ label: 'Strongest watch', points: seats.map((s) => (pub.largest === s ? 2 : 0)) });
	rows.push({
		label: 'Relics',
		points: seats.map((s) => fp[s] - rows.reduce((a, r) => a + r.points[s], 0))
	});
	return rows;
}

/** What a cost still lacks, per good. */
export const missingOf = (cost: Counts, have: Counts) =>
	cost.map((n, r) => Math.max(0, n - have[r])) as Counts;

/**
 * The few words a blocked tile shows under its cost: what's missing, or that there's no spot.
 */
export function shortReason(cost: Counts, why: string, have: Counts): string {
	const missing = missingOf(cost, have);
	const kinds = missing.filter((n) => n > 0).length;
	if (kinds === 1) return `Need ${countsText(missing)}`;
	if (kinds > 1) return `Need ${total(missing)} more`;
	return why === 'Nowhere to build one' ? 'No spot free' : why;
}

/** What the prompt's attention depends on. */
export interface Moment {
	tone: Status['tone'];
	phase: string;
	myTurn: boolean;
	/** A staged move or a card's targets wait for you. */
	confirming: boolean;
	canClaim: boolean;
	/** Your move is being sent. */
	busy: boolean;
}

/**
 * How hard the prompt calls for you: `urgent` keeps pulsing until you act; `open` (your turn to
 * trade and build, as long as you like) pulses briefly and stays lit; nothing when it isn't you.
 */
export function urgency(m: Moment): 'urgent' | 'open' | undefined {
	if (m.tone !== 'turn' || m.busy) return undefined;
	return m.phase === 'main' && m.myTurn && !m.confirming && !m.canClaim ? 'open' : 'urgent';
}

/** The last thing each seat did ("built a settlement"), from the recent events. */
export function lastDoneOf(
	events: readonly Event[],
	who: (seat: number) => string,
	text: (e: Event) => string | null
): Map<number, string> {
	const out = new Map<number, string>();
	for (const e of events.slice(-40).reverse()) {
		const s = actor(e);
		if (s === null || out.has(s)) continue;
		const t = text(e);
		if (!t) continue;
		const lead = `${who(s)} `;
		out.set(s, (t.startsWith(lead) ? t.slice(lead.length) : t).replace(/\.$/, ''));
	}
	return out;
}
