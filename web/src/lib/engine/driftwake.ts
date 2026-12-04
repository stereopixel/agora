/** Driftwake views and actions as the engine serializes them (crates/games/driftwake). */
import type { Place } from './index.js';

export type { Place };

export type Kind = 'reactor' | 'thruster' | 'shield' | 'damage1' | 'damage2' | 'damage3' | 'miss';
export type Req = 'reactor' | 'thruster' | 'shield' | 'damage' | 'crew';
export type Maker = 'halcyon' | 'kestrel' | 'veil' | 'marrow' | 'hollins';
export type JobKind = 'rescue' | 'haul' | 'bounty' | 'survey';
/** D12, D13: a crew of 3–5, two players with hired hands, or one alone for ten rounds. */
export type Mode = 'crew' | 'duel' | 'solo';
export type PhaseName =
	| 'setup'
	| 'keep'
	| 'planning'
	| 'negotiate'
	| 'holdDock'
	| 'execute'
	| 'rewards'
	| 'refit'
	| 'buying'
	| 'ambitions'
	| 'over';

export interface Config {
	/** D13.4: a solo game without the four-dice jobs. */
	noBigJobs: boolean;
}

/** A card and its face: an action card `0..=6` (`Kind` order), crew `100 + id`, ambition `200 + id`. */
export interface Shown {
	card: number;
	face: number;
}

/** How a card is played: the choices some crew and modules ask for (D7.9, D7.10). */
export interface How {
	req: Req | null;
	alt: boolean;
	die: number | null;
	dice: number[];
	trash: Shown | null;
	cards: Shown[];
	crew: number | null;
	ram: boolean;
}

export type Ability =
	| { type: 'shadeBattery'; cards: Shown[] }
	| { type: 'patchWall'; cards: Shown[] }
	| { type: 'twinPress'; cards: Shown[]; kind: Kind; how: How }
	| { type: 'overcharge'; card: Shown }
	| { type: 'slugDriver'; card: Shown }
	| { type: 'twinTurrets'; cards: Shown[] }
	| { type: 'relayStack'; cards: Shown[] }
	| { type: 'hiveRack'; card: Shown }
	| { type: 'graftHull'; card: Shown }
	| { type: 'mirrorBay'; card: number; how: How }
	| { type: 'chaser'; cards: Shown[] };

/** One seat's part of a job's terms (D5.1). */
export interface Share {
	seat: number;
	renown: number;
	scrip: number;
	bonus: number;
	dice: number;
}

export interface Proposal {
	id: number;
	from: number;
	shares: Share[];
	/** Who has accepted so far (the author has). */
	accepted: number[];
}

export interface Die {
	face: number;
	negated: boolean;
}

export interface WorkView {
	seat: number;
	actions: number;
	/** Peril dice this seat's share carries. */
	assigned: number;
	dice: Die[];
	ready: boolean;
	passed: boolean;
	blocks: number;
	peril: number;
	damage: number;
	reactors: number;
	thrusters: number;
	shields: number;
	crew: number;
}

export type Prompt =
	| { type: 'peek'; seat: number }
	| { type: 'search'; seat: number }
	| { type: 'cobb'; seat: number; cards: number[] }
	| { type: 'pell'; seat: number };

export interface RunView {
	job: number;
	slot: number;
	shares: Share[];
	stage: 'ready' | 'play';
	floor: number;
	work: WorkView[];
	/** Played toward each requirement (`Req` order). */
	count: [number, number, number, number, number];
	damage: number;
	reduce: [number, number, number, number, number];
	passive: [number, number, number, number, number];
	/** Still needed of each requirement. */
	left: [number, number, number, number, number];
	vos: number;
	hired: number;
	oweRenown: number;
	oweScrip: number;
	prompts: Prompt[];
	/** Tamsin Rook's three, face up. */
	peek: Shown[];
}

export interface SeatView {
	renown: number;
	scrip: number;
	modules: number[];
	/** Cards in this player's deck by kind (`Kind` order). */
	kinds: [number, number, number, number, number, number, number];
	crew: number[];
	claimed: number[];
	hand: number;
	draw: number;
	/** Faces, top last. */
	discard: number[];
	play: Shown[];
	ambitions: number;
	handLimit: number;
	netWorth: number;
}

export type Event =
	| { type: 'firstCaptain'; seat: number; dice: number[][] }
	| { type: 'turn'; seat: number; turn: number }
	| { type: 'swappedJob'; seat: number; job: number; paid: boolean }
	| { type: 'heldDock'; seat: number }
	| { type: 'negotiating'; seat: number; job: number }
	| { type: 'proposed'; seat: number; id: number }
	| { type: 'accepted'; seat: number; id: number }
	| { type: 'declined'; seat: number; id: number }
	| { type: 'gaveUp'; seat: number; job: number }
	| { type: 'launched'; job: number; shares: Share[] }
	| { type: 'rolled'; seat: number; dice: number[] }
	| { type: 'played'; seat: number; face: number; kind: Kind | null }
	| { type: 'used'; seat: number; module: string }
	| { type: 'hired'; seat: number; face: number }
	| { type: 'drew'; seat: number; count: number }
	| { type: 'trashed'; seat: number; face: number }
	| { type: 'floor'; seat: number }
	| { type: 'done'; job: number; success: boolean }
	| { type: 'paid'; seat: number; renown: number; scrip: number }
	| { type: 'peril'; seat: number; lost: number }
	| { type: 'installed'; seat: number; module: number }
	| { type: 'removed'; seat: number; module: number }
	| { type: 'bought'; seat: number; module: number | null; crew: number | null }
	| { type: 'claimed'; seat: number; ambition: number }
	| { type: 'forfeit'; seat: number };

export interface PublicView {
	seats: number;
	mode: Mode;
	captain: number;
	turn: number;
	phase: PhaseName;
	/** Negotiations given up this turn (D4.3.1: two at most). */
	negotiated: number;
	swapped: boolean;
	/** The Board slot under negotiation. */
	negotiating: number | null;
	proposals: Proposal[];
	/** Job ids, by slot. */
	board: (number | null)[];
	jobsLeft: number;
	/** Module ids, by slot. */
	yard: (number | null)[];
	modulesLeft: number;
	crewRow: Shown[];
	crewLeft: number;
	mercRow: Shown[];
	mercLeft: number;
	mercRound: number;
	supply: [number, number, number, number, number, number, number];
	players: SeatView[];
	run: RunView | null;
	success: boolean | null;
	/** Seat taking a bonus card; the module or crew card drawn, waiting on keep or not. */
	bonus: [number, number | null, Shown | null] | null;
	refit: number | null;
	claiming: number[];
	deciding: number[];
	waiting: number[];
	events: Event[];
	logged: number;
	seq: number;
	/** The standings once the game is over. */
	outcome: Place[] | null;
	/** Solo: the final score (D13.5). */
	score: number | null;
	revoked: number | null;
}

export interface AmbitionView {
	card: number;
	id: number;
	met: boolean;
}

export interface PrivateView {
	seat: number;
	hand: Shown[];
	ambitions: AmbitionView[];
	/** Lio Brand: the draw pile being searched. */
	search: Shown[];
	handKinds: [number, number, number, number, number, number, number];
}

export type Action =
	| { type: 'keepAmbitions'; drop: number }
	| { type: 'swapJob'; slot: number }
	| { type: 'holdDock' }
	| { type: 'solo'; slot: number }
	| { type: 'negotiate'; slot: number }
	| { type: 'propose'; shares: Share[] }
	| { type: 'accept'; id: number }
	| { type: 'decline'; id: number }
	| { type: 'launch'; id: number; order: number[] }
	| { type: 'goSolo' }
	| { type: 'giveUp' }
	| { type: 'ready'; fewer: boolean; claims: string[] }
	| { type: 'play'; card: Shown; how: How }
	| { type: 'use'; ability: Ability }
	| { type: 'hire'; card: number; how: How }
	| { type: 'pass'; to: number | null }
	| { type: 'pick'; card: Shown | null; how: How }
	| { type: 'trash'; card: Shown | null }
	| { type: 'bonusDeck'; crew: boolean }
	| { type: 'bonusKeep'; keep: boolean }
	| { type: 'remove'; module: number }
	| { type: 'buyModule'; slot: number }
	| { type: 'buyCrew'; card: number }
	| { type: 'swapModule'; slot: number }
	| { type: 'swapCrew'; card: number }
	| { type: 'clear'; slot: number }
	| { type: 'done' }
	| { type: 'claim'; cards: Shown[] };

export type ActionOf<T extends Action['type']> = Extract<Action, { type: T }>;

/** Driftwake has no moves a client makes by itself. */
export function driftwakeAutoMoves(): Action | null {
	return null;
}
