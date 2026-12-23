/**
 * What the bar says while a story tells each event: a short sentence that fits a phone's bar, and
 * its detail on the line under it. The log keeps the full sentences (`table.logic.ts`). Pure.
 */
import { PROGRESS_NAMES, RANK_NAMES, TRACK_NAMES } from '#lib/engine/ashfleet.js';
import {
	DEV_NAMES,
	GOODS,
	TERRAIN_NAMES,
	countsText,
	total,
	type Event,
	type Terrain
} from '#lib/engine/emberholm.js';

import { aGood } from './table.logic.js';

export interface Caption {
	title: string;
	sub?: string;
}
export interface CaptionCtx {
	me: number;
	/** "Ada"; "You" for you. */
	who: (seat: number) => string;
	terrain: Terrain[];
	/** The good a theft moved, when your own hand shows it. */
	named: number | null;
}

const BUILT = { road: 'a road', settlement: 'a settlement', city: 'a city' } as const;

export function captionOf(e: Event, c: CaptionCtx): Caption {
	/** "Ada builds", "You build". */
	const does = (s: number, verb: string, verbs = `${verb}s`) =>
		`${c.who(s)} ${s === c.me ? verb : verbs}`;
	const whom = (s: number) => (s === c.me ? 'you' : c.who(s));
	const land = (h: number) => TERRAIN_NAMES[c.terrain[h] ?? 'desert'].toLowerCase();
	switch (e.type) {
		case 'rolled': {
			const n = e.dice[0] + e.dice[1];
			return { title: `${c.who(e.seat)} rolled ${n}`, ...(n === 7 && { sub: 'The robber moves' }) };
		}
		case 'produced':
			return { title: 'The island pays' };
		case 'shortage':
			return { title: `No ${GOODS[e.resource]} left`, sub: 'The bank is out: nobody gets any' };
		case 'discarded':
			return { title: `${does(e.seat, 'discard')} ${total(e.cards)}`, sub: countsText(e.cards) };
		case 'robber':
			return { title: `${does(e.seat, 'move')} the robber`, sub: `To the ${land(e.hex)}` };
		case 'took':
			return e.got
				? {
						title: `${does(e.seat, 'rob')} ${whom(e.from)}`,
						sub: c.named === null ? 'One card, face down' : `The card is ${GOODS[c.named]}`
					}
				: { title: 'Nothing to take', sub: `${does(e.from, 'have', 'has')} no cards` };
		case 'built':
			return { title: `${does(e.seat, 'build')} ${BUILT[e.piece]}` };
		case 'bought':
			return { title: `${does(e.seat, 'buy')} a card`, sub: 'A development card' };
		case 'played':
			return { title: `${does(e.seat, 'play')} ${DEV_NAMES[e.dev]}` };
		case 'harvest':
			return { title: `${does(e.seat, 'harvest')}`, sub: `${countsText(e.took)} from the bank` };
		case 'cornered':
			return {
				title: `${does(e.seat, 'corner')} ${GOODS[e.resource]}`,
				sub: `${e.took} handed over`
			};
		case 'banked':
			return {
				title: `${does(e.seat, 'trade')} with the bank`,
				sub: `${countsText(e.gave)} for ${aGood(e.got)}`
			};
		case 'traded':
			return {
				title: `${does(e.from, 'trade')} with ${whom(e.to)}`,
				sub: `${countsText(e.gave)} for ${countsText(e.got)}`
			};
		case 'bonus': {
			const what = e.bonus === 'road' ? 'Longest road' : 'Strongest watch';
			return e.seat === null
				? { title: `${what} is open`, sub: 'Nobody holds it now' }
				: { title: what, sub: `${does(e.seat, 'take')} it: 2 points` };
		}
		case 'won':
			return { title: `${does(e.seat, 'win')}!` };
		case 'ash':
			return ashCaption(e.event, does, whom);
		case 'tide':
			return tideCaption(e.event, does, land);
	}
}

/** Several pieces built at once: a settlement and its road, or the two free roads. */
export function builtCaption(all: Extract<Event, { type: 'built' }>[], c: CaptionCtx): Caption {
	const { seat } = all[0];
	const roads = all.every((e) => e.piece === 'road');
	const what =
		all.length > 1 && (roads || all.length > 2)
			? `${all.length} ${roads ? 'roads' : 'pieces'}`
			: all.map((e) => BUILT[e.piece]).join(' and ');
	return { title: `${c.who(seat)} ${seat === c.me ? 'build' : 'builds'} ${what}` };
}

type Does = (s: number, verb: string, verbs?: string) => string;

function ashCaption(
	a: Extract<Event, { type: 'ash' }>['event'],
	does: Does,
	whom: (s: number) => string
): Caption {
	switch (a.type) {
		case 'event':
			return { title: 'The event die' };
		case 'fleet':
			return { title: 'The fleet sails closer' };
		case 'attack':
			return {
				title: a.held ? 'The island holds' : 'The fleet wins',
				sub: `Fleet ${a.fleet} against island ${a.island}`
			};
		case 'pillaged':
			return { title: `${does(a.seat, 'lose')} a city`, sub: 'Burned by the fleet' };
		case 'shield':
			return { title: `${does(a.seat, 'take')} a Shield`, sub: 'For defending the island' };
		case 'drew':
			return { title: `${does(a.seat, 'draw')} a card`, sub: `From ${TRACK_NAMES[a.track]}` };
		case 'point':
			return { title: `${does(a.seat, 'score')} a point`, sub: PROGRESS_NAMES[a.kind] };
		case 'used':
			return { title: `${does(a.seat, 'play')} ${PROGRESS_NAMES[a.kind]}` };
		case 'dropped':
			return { title: `${does(a.seat, 'return')} a card`, sub: 'One progress card too many' };
		case 'improved':
			return {
				title: `${does(a.seat, 'improve')} a city`,
				sub: `${TRACK_NAMES[a.track]} level ${a.level}`
			};
		case 'metropolis':
			return {
				title: `${does(a.seat, 'raise')} a metropolis`,
				sub: `${TRACK_NAMES[a.track]}: 2 more points`
			};
		case 'palisade':
			return { title: `${does(a.seat, 'build')} a palisade` };
		case 'raised':
			return { title: `${does(a.seat, 'raise')} a guard` };
		case 'promoted':
			return {
				title: `${does(a.seat, 'promote')} a guard`,
				sub: `Now a ${RANK_NAMES[a.rank].toLowerCase()}`
			};
		case 'activated':
			return { title: `${does(a.seat, 'activate')} a guard` };
		case 'moved':
			return { title: `${does(a.seat, 'move')} a guard` };
		case 'displaced':
			return {
				title: `${does(a.seat, 'push', 'pushes')} a guard off`,
				sub: `It was ${whom(a.owner)}${whom(a.owner) === 'you' ? 'rs' : '’s'}`
			};
		case 'removed':
			return { title: `${does(a.seat, 'give')} up a guard` };
		case 'gave':
			return { title: `${does(a.from, 'give')} ${whom(a.to)} cards`, sub: countsText(a.cards) };
		case 'took':
			return {
				title: `${does(a.seat, 'collect')} goods`,
				sub: `${countsText(a.cards)} from the bank`
			};
		case 'swapped':
			return { title: 'Two numbers swap' };
		case 'cistern':
			return { title: `${does(a.seat, 'pick')} ${aGood(a.good)}`, sub: 'From the cistern' };
		case 'factor':
			return { title: `${does(a.seat, 'hold')} the Factor` };
	}
}

function tideCaption(
	a: Extract<Event, { type: 'tide' }>['event'],
	does: Does,
	land: (h: number) => string
): Caption {
	switch (a.type) {
		case 'ship':
			return { title: `${does(a.seat, 'build')} a ship` };
		case 'moved':
			return { title: `${does(a.seat, 'sail')} a ship` };
		case 'corsair':
			return { title: `${does(a.seat, 'send')} the corsair` };
		case 'picked':
			return { title: `${does(a.seat, 'mine')} the vein`, sub: countsText(a.took) };
		case 'revealed':
			return { title: 'The mist lifts', sub: `${does(a.seat, 'find')} ${land(a.hex)}` };
		case 'landfall':
			return {
				title: `${does(a.seat, 'make')} landfall`,
				sub: `A new island: ${a.points === 1 ? '1 point' : `${a.points} points`}`
			};
		case 'cloth':
			return { title: `${does(a.seat, 'weave')} ${a.n} cloth` };
		case 'rescued':
			return { title: `${does(a.seat, 'bring')} kin home` };
		case 'stage':
			return { title: `${does(a.seat, 'build')} the works`, sub: `Stage ${a.stage}` };
		case 'raided':
			return a.left
				? {
						title: `${does(a.seat, 'raid')} a keep`,
						sub: a.left === 1 ? '1 wall still stands' : `${a.left} walls still stand`
					}
				: { title: `${does(a.seat, 'take')} a keep` };
	}
}
