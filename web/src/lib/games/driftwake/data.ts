/**
 * Driftwake's tables, from the engine (`rules.json`, written by `UPDATE_RULES=1 cargo test -p
 * game_driftwake`: never retyped here), and the words the table uses for them.
 */
import rulesJson from './rules.json';
import type { ContractKind, Kind, Maker, Req } from '#lib/engine/driftwake.js';

export interface ContractDef {
	id: number;
	name: string;
	kind: ContractKind;
	/** Per requirement, `REQS` order. */
	need: [number, number, number, number, number];
	dice: number;
	prestige: number;
	credits: number;
	bonus: number;
}

export interface ShipPartDef {
	id: number;
	name: string;
	maker: Maker;
	cost: number;
	adds: Kind[];
	ability: string;
	text: string;
}

export interface CrewDef {
	id: number;
	name: string;
	role: string;
	maker: Maker;
	cost: number;
	ability: string;
	text: string;
}

export interface ObjectiveDef {
	id: number;
	name: string;
	goal: string;
	text: string;
}

export interface Rules {
	contracts: ContractDef[];
	shipParts: ShipPartDef[];
	crew: CrewDef[];
	objectives: ObjectiveDef[];
	dieFaces: number[];
	hand: number;
	wideHand: number;
	sockets: number;
	negotiations: number;
	soloRounds: number;
	soloRanks: [string, number][];
	startDeck: [Kind, number][];
	mercDeck: [Kind, number][];
	supply: [Kind, number][];
	startCredits: number;
	winPrestige: number;
}

export const RULES = rulesJson as unknown as Rules;

/** The engine's order of action-card kinds (a kind's face is its index). */
export const KINDS: Kind[] = [
	'reactor',
	'thruster',
	'shield',
	'damage1',
	'damage2',
	'damage3',
	'miss'
];
export const REQS: Req[] = ['reactor', 'thruster', 'shield', 'damage', 'crew'];
export const MAKERS: Maker[] = ['halcyon', 'kestrel', 'veil', 'marrow', 'hollins'];
export const CREW_BASE = 100;
export const OBJECTIVE_BASE = 200;

export const KIND_NAME: Record<Kind, string> = {
	reactor: 'Reactor',
	thruster: 'Thruster',
	shield: 'Shield',
	damage1: 'Damage 1',
	damage2: 'Damage 2',
	damage3: 'Damage 3',
	miss: 'Miss'
};

/** What each kind does when played (D7.1–D7.5). */
export const KIND_TEXT: Record<Kind, string> = {
	reactor: '+2 Actions. Counts as 1 Reactor.',
	thruster: '+2 Cards. Counts as 1 Thruster.',
	shield: 'Blocks 1 of your hazard. Counts as 1 Shield.',
	damage1: '1 Damage.',
	damage2: '2 Damage.',
	damage3: '3 Damage.',
	miss: 'Nothing. Some ship parts and crew use it.'
};

export const REQ_NAME: Record<Req, string> = {
	reactor: 'Reactor',
	thruster: 'Thruster',
	shield: 'Shield',
	damage: 'Damage',
	crew: 'Crew'
};

export const MAKER_NAME: Record<Maker, string> = {
	halcyon: 'Halcyon',
	kestrel: 'Kestrel Works',
	veil: 'Veil Drives',
	marrow: 'Marrow Arms',
	hollins: 'Hollins'
};

export const CONTRACT_KIND_NAME: Record<ContractKind, string> = {
	rescue: 'Rescue',
	haul: 'Haul',
	bounty: 'Bounty',
	survey: 'Survey'
};

/** The colour token of a requirement: a kind shares its requirement's (`--dw-*`). */
export const REQ_COLOR: Record<Req, string> = {
	reactor: 'var(--dw-reactor)',
	thruster: 'var(--dw-thruster)',
	shield: 'var(--dw-shield)',
	damage: 'var(--dw-damage)',
	crew: 'var(--dw-crew)'
};

export const MAKER_COLOR: Record<Maker, string> = {
	halcyon: 'var(--dw-halcyon)',
	kestrel: 'var(--dw-kestrel)',
	veil: 'var(--dw-veil)',
	marrow: 'var(--dw-marrow)',
	hollins: 'var(--dw-hollins)'
};

export function reqOfKind(k: Kind): Req | null {
	if (k === 'miss') return null;
	return k.startsWith('damage') ? 'damage' : (k as Req);
}

export const kindOf = (face: number): Kind | null => KINDS[face] ?? null;
export const crewOf = (face: number): CrewDef | null =>
	face >= CREW_BASE && face < OBJECTIVE_BASE ? (RULES.crew[face - CREW_BASE] ?? null) : null;
export const objectiveOf = (face: number): ObjectiveDef | null =>
	face >= OBJECTIVE_BASE ? (RULES.objectives[face - OBJECTIVE_BASE] ?? null) : null;
export const contract = (id: number): ContractDef => RULES.contracts[id];
export const shipPartDef = (id: number): ShipPartDef => RULES.shipParts[id];

/** A card's name: a kind's, a crew member's or an objective's. */
export function faceName(face: number): string {
	const k = kindOf(face);
	if (k) return KIND_NAME[k];
	return crewOf(face)?.name ?? objectiveOf(face)?.name ?? 'Card';
}

/** The colour a card is drawn in: its requirement's, or its maker's for crew. */
export function faceColor(face: number): string {
	const k = kindOf(face);
	if (k) {
		const r = reqOfKind(k);
		return r ? REQ_COLOR[r] : 'var(--dw-miss)';
	}
	const c = crewOf(face);
	return c ? MAKER_COLOR[c.maker] : 'var(--dw-crew)';
}

/** A contract's rewards in a few words: "2 Prestige · 5 Credits · 1 bonus". */
export function rewards(j: Pick<ContractDef, 'prestige' | 'credits' | 'bonus'>): string {
	const parts = [];
	if (j.prestige) parts.push(`${j.prestige} Prestige`);
	if (j.credits) parts.push(`${j.credits} Credits`);
	if (j.bonus) parts.push(`${j.bonus} bonus`);
	return parts.join(' · ') || 'nothing';
}

/** Solo rank for a score (D13.5). */
export function soloRank(score: number): string {
	let rank = RULES.soloRanks[0][0];
	for (const [name, at] of RULES.soloRanks) if (score >= at) rank = name;
	return rank;
}
