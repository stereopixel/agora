/** What things on a Driftwake table mean, in a few sentences: tooltips and sheets. Pure. */
import type { Maker, Req, Share } from '#lib/engine/driftwake.js';
import {
	CONTRACT_KIND_NAME,
	KINDS,
	KIND_NAME,
	MAKER_NAME,
	REQS,
	REQ_NAME,
	RULES,
	contract,
	shipPartDef,
	rewards
} from './data.js';
import { shareText } from './plan.js';

const dice = (n: number) => `${n} hazard ${n === 1 ? 'die' : 'dice'}`;

export function contractHelp(id: number): string {
	const j = contract(id);
	const need = REQS.flatMap((r, i) => (j.need[i] ? [`${j.need[i]} ${REQ_NAME[r]}`] : []));
	return `${j.name} (${CONTRACT_KIND_NAME[j.kind]}). Needs ${need.join(', ') || 'nothing'}. ${
		j.dice ? `${dice(j.dice)}: each rolls 0, 1 or 2 hazard` : 'No hazard dice'
	}. Pays ${rewards(j)}.`;
}

export const REQ_HELP: Record<Req, string> = {
	reactor: 'Reactor: counts toward the contract and gives +2 Actions.',
	thruster: 'Thruster: counts toward the contract and draws 2 cards.',
	shield: 'Shield: counts toward the contract and blocks 1 of your hazard.',
	damage: 'Damage: Damage cards and abilities that deal it.',
	crew: 'Crew: every crew card played counts as 1.'
};

/** The objectives that count a maker's ship parts (D10.6). */
export function makerObjectives(maker: Maker): string[] {
	const name = MAKER_NAME[maker].split(' ')[0];
	return RULES.objectives
		.filter(
			(a) => a.name === `${name} Loyalist` || (a.name === 'Patchwork' && a.text.includes(name))
		)
		.map((a) => `${a.name}: ${a.text}`);
}

export function shipPartHelp(id: number): string {
	const m = shipPartDef(id);
	const adds = m.adds.length
		? ` Adds ${m.adds.map((k) => KIND_NAME[k]).join(', ')} to its owner's discard pile.`
		: '';
	return `${m.text}${adds} ${MAKER_NAME[m.maker]}. ${makerObjectives(m.maker).join(' ')}`.trim();
}

export function shareHelp(s: Share): string {
	return `Gets ${shareText({ ...s, dice: 0 })} if the contract succeeds, and rolls ${
		s.dice ? dice(s.dice) : 'no dice'
	} either way.`;
}

export const WORK_HELP = {
	hazard: 'Hazard not blocked: that much Prestige is lost when the contract ends, success or not.',
	actions: 'Actions left: playing a card costs 1.',
	floor: 'Whoever has the floor plays cards and uses abilities until they pass.'
};

export const MISSION_LEADER_HELP =
	'The Mission Leader picks the contract, sets its terms, orders play and buys.';

export const DECK_HELP = {
	contracts: 'Contracts left to turn up. The contract discards are shuffled back when it runs out.',
	shipParts: 'Ship Parts left in the deck. An empty deck leaves gaps in the Armory.',
	crew: 'Crew left in the deck. An empty deck leaves gaps in the Armory.',
	hands: 'Hired hands left in their deck; each used one is gone until it is reshuffled.'
};

export function supplyRows(supply: readonly number[]) {
	return KINDS.map((k, face) => ({
		face,
		name: KIND_NAME[k],
		left: supply[face],
		of: RULES.supply.find(([kind]) => kind === k)?.[1] ?? 0
	}));
}

export const TILE_HELP: Record<string, string> = {
	solo: 'Take a contract with no allies: you roll every hazard die and keep all the pay.',
	negotiate: `Open a contract to terms: split pay and dice with allies. ${RULES.negotiations} negotiations a turn.`,
	swap: 'Once a turn: put a contract under its deck for 1 Credits and turn up another.',
	base: 'Skip the contract: draw 2 objectives and keep 1, take 1 Credits, replace a contract for free, then buy.',
	terms: 'Say who joins and who gets which reward and die. Everyone named must agree.',
	shipPart: 'The "as 1 Action", "discard" and "once per contract" abilities of your ship parts.',
	hire: 'A hired hand helps this contract once, paid out of the Mission Leader’s share.',
	buy: 'Buy ship parts and crew from the Armory with Credits, as many as you can pay for.',
	swapArmory: 'Once a turn: put a Armory card under its deck for 1 Credits and turn up another.',
	clear: 'Solo: put a ship part that only helps allies under its deck for free.'
};
