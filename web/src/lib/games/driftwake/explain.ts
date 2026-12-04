/** What things on a Driftwake table mean, in a few sentences: tooltips and sheets. Pure. */
import type { Maker, Req, Share } from '#lib/engine/driftwake.js';
import {
	JOB_KIND_NAME,
	KINDS,
	KIND_NAME,
	MAKER_NAME,
	REQS,
	REQ_NAME,
	RULES,
	job,
	moduleDef,
	rewards
} from './data.js';
import { shareText } from './plan.js';

const dice = (n: number) => `${n} peril ${n === 1 ? 'die' : 'dice'}`;

export function jobHelp(id: number): string {
	const j = job(id);
	const need = REQS.flatMap((r, i) => (j.need[i] ? [`${j.need[i]} ${REQ_NAME[r]}`] : []));
	return `${j.name} (${JOB_KIND_NAME[j.kind]}). Needs ${need.join(', ') || 'nothing'}. ${
		j.dice ? `${dice(j.dice)}: each rolls 0, 1 or 2 peril` : 'No peril dice'
	}. Pays ${rewards(j)}.`;
}

export const REQ_HELP: Record<Req, string> = {
	reactor: 'Reactor: counts toward the job and gives +2 Actions.',
	thruster: 'Thruster: counts toward the job and draws 2 cards.',
	shield: 'Shield: counts toward the job and blocks 1 of your peril.',
	damage: 'Damage: Damage cards and abilities that deal it.',
	crew: 'Crew: every crew card played counts as 1.'
};

/** The ambitions that count a maker's modules (D10.6). */
function makerAmbitions(maker: Maker): string[] {
	const name = MAKER_NAME[maker].split(' ')[0];
	return RULES.ambitions
		.filter(
			(a) => a.name === `${name} Loyalist` || (a.name === 'Patchwork' && a.text.includes(name))
		)
		.map((a) => `${a.name}: ${a.text}`);
}

export function moduleHelp(id: number): string {
	const m = moduleDef(id);
	const adds = m.adds.length
		? ` Adds ${m.adds.map((k) => KIND_NAME[k]).join(', ')} to its owner's discard pile.`
		: '';
	return `${m.text}${adds} ${MAKER_NAME[m.maker]}. ${makerAmbitions(m.maker).join(' ')}`.trim();
}

export function shareHelp(s: Share): string {
	return `Gets ${shareText({ ...s, dice: 0 })} if the job succeeds, and rolls ${
		s.dice ? dice(s.dice) : 'no dice'
	} either way.`;
}

export const WORK_HELP = {
	peril: 'Peril not blocked: that much Renown is lost when the job ends, success or not.',
	actions: 'Actions left: playing a card costs 1.',
	floor: 'Whoever has the floor plays cards and uses abilities until they pass.'
};

export const CAPTAIN_HELP = 'The Captain picks the job, sets its terms, orders play and buys.';

export const DECK_HELP = {
	jobs: 'Jobs left to turn up. The job discards are shuffled back when it runs out.',
	modules: 'Modules left in the deck. An empty deck leaves gaps in the Yard.',
	crew: 'Crew left in the deck. An empty deck leaves gaps in the Yard.',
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
	solo: 'Take a job with no allies: you roll every peril die and keep all the pay.',
	negotiate: `Open a job to terms: split pay and dice with allies. ${RULES.negotiations} negotiations a turn.`,
	swap: 'Once a turn: put a job under its deck for 1 Scrip and turn up another.',
	dock: 'Skip the job: draw 2 ambitions and keep 1, take 1 Scrip, replace a job for free, then buy.',
	terms: 'Say who joins and who gets which reward and die. Everyone named must agree.',
	module: 'The "as 1 Action", "discard" and "once per job" abilities of your modules.',
	hire: 'A hired hand helps this job once, paid out of the Captain’s share.',
	buy: 'Buy modules and crew from the Yard with Scrip, as many as you can pay for.',
	swapYard: 'Once a turn: put a Yard card under its deck for 1 Scrip and turn up another.',
	clear: 'Solo: put a module that only helps allies under its deck for free.'
};
