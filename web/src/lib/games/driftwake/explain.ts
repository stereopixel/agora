/** What things on a Driftwake table mean, in a few sentences: tooltips and sheets. Pure. */
import {
	CONTRACT_KIND_NAME,
	KINDS,
	KIND_NAME,
	REQS,
	REQ_NAME,
	RULES,
	contract,
	rewards
} from './data.js';

const dice = (n: number) => `${n} hazard ${n === 1 ? 'die' : 'dice'}`;

export function contractHelp(id: number): string {
	const j = contract(id);
	const need = REQS.flatMap((r, i) => (j.need[i] ? [`${j.need[i]} ${REQ_NAME[r]}`] : []));
	return `${j.name} (${CONTRACT_KIND_NAME[j.kind]}). Needs ${need.join(', ') || 'nothing'}. ${
		j.dice ? `${dice(j.dice)}: each rolls 0, 1 or 2 hazard` : 'No hazard dice'
	}. Pays ${rewards(j)}.`;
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
