/**
 * Tidewild, Emberholm's seafaring expansion (crates/games/emberholm/TIDEWILD.md): its views,
 * actions and events as the engine serializes them, the scenarios, and their names. Every
 * number comes from the engine's `rules.json`.
 */
import rules from '#lib/games/emberholm/rules.json';
import type { Counts, Terrain } from './emberholm.js';

export type Scenario =
	| 'newShores'
	| 'archipelago'
	| 'fogbound'
	| 'ashenDivide'
	| 'weavers'
	| 'lostKin'
	| 'greatWorks'
	| 'wolfKeeps';

/** T14–T17: what a goal scenario plays for. */
export type Goal = 'weavers' | 'kin' | 'works' | 'keeps';

/** A goal scenario's state: its spots (hexes), what each still holds, what each seat gained. */
export interface GoalState {
	goal: Goal;
	spots: number[];
	/** Per spot: cloth (T14), kin waiting (T15), unused (T16), walls standing (T17). */
	left: number[];
	/** Per seat: cloth, kin home, stages, keeps taken. */
	tally: number[];
	/** T17: a raid was made this turn. */
	raided: boolean;
}

export interface TideView {
	scenario: Scenario;
	/** The board's name (`maps/<map>.json`). */
	map: string;
	ships: (number | null)[];
	corsair: number;
	moved: boolean;
	fresh: number[];
	/** T6.1: landfall points per seat. */
	landfall: number[];
	shipsLeft: number[];
	/** T8: hexes still under mist. */
	mist: number;
	winPoints: number;
	/** T4.2: picks still owed, per seat. */
	pick: number[] | null;
	/** T14–T17 */
	goal: GoalState | null;
}

export interface TidePrivate {
	shipSides: number[];
	/** T3.6: `[from, to]`. */
	moves: [number, number][];
	/** T16: a stage may be built now (cost aside). */
	work: boolean;
	/** T17: keeps that may be raided now (cost aside). */
	raids: number[];
}

export type TideAction =
	| { type: 'ship'; side: number; pay: number[] }
	| { type: 'settle'; corner: number; side: number }
	| { type: 'move'; from: number; to: number }
	| { type: 'corsair'; hex: number; victim: number | null }
	| { type: 'pick'; goods: number[] }
	| { type: 'work'; pay: number[] }
	| { type: 'raid'; hex: number; pay: number[] };

export type TideEvent =
	| { type: 'ship'; seat: number; at: number }
	| { type: 'moved'; seat: number; from: number; to: number }
	| { type: 'corsair'; seat: number; hex: number }
	| { type: 'picked'; seat: number; took: Counts }
	| { type: 'revealed'; seat: number; hex: number; terrain: Terrain; token: number | null }
	| { type: 'landfall'; seat: number; at: number; points: number }
	| { type: 'cloth'; seat: number; hex: number; n: number }
	| { type: 'rescued'; seat: number; hex: number }
	| { type: 'stage'; seat: number; stage: number }
	| { type: 'raided'; seat: number; hex: number; left: number };

/** T3.1 */
export const SHIP_COST: Counts = rules.tidewild.shipCost;
export const SHIPS: number = rules.tidewild.ships;
/** T14 */
export const LOOM_CLOTH: number = rules.tidewild.goals.loomCloth;
/** T16 */
export const STAGES: number = rules.tidewild.goals.stages;
export const STAGE_COST: Counts = rules.tidewild.goals.stageCost;
/** T17 */
export const WALLS: number = rules.tidewild.goals.walls;
export const RAID_COST: Counts = rules.tidewild.goals.raidCost;

/** Points a seat has from its tally (T14–T17). */
export function goalPoints(goal: Goal, tally: number): number {
	switch (goal) {
		case 'weavers':
			return Math.floor(tally / 2);
		case 'kin':
			return tally;
		case 'works':
			return tally + (tally >= STAGES ? 2 : 0);
		case 'keeps':
			return 2 * tally;
	}
}

/** Each scenario's numbers, from the engine. */
export const SCENARIO_RULES = Object.fromEntries(
	rules.tidewild.scenarios.map((s) => [s.id, s])
) as unknown as Record<
	Scenario,
	{
		id: Scenario;
		winPoints: number;
		/** TA1: with Ashfleet on. */
		winWithAshfleet: number;
		/** TA1: whether it may be played with Ashfleet. */
		ashfleetOk: boolean;
		goal: Goal | null;
		landfall: number;
		maps: Record<string, string>;
	}
>;

/** Points to win `id`, taking Ashfleet into account. */
export function scenarioWinPoints(id: Scenario, withAshfleet: boolean): number {
	const r = SCENARIO_RULES[id];
	return withAshfleet ? r.winWithAshfleet : r.winPoints;
}

/** Compact goal tag for a scenario (`"14 pts"` or `"16 pts"` with Ashfleet). */
export function scenarioTag(id: Scenario, on: readonly string[]): string {
	const r = SCENARIO_RULES[id];
	const pts = on.includes('ashfleet') && r.ashfleetOk ? r.winWithAshfleet : r.winPoints;
	return `First to ${pts}`;
}

/** The scenarios as the lobby offers them (names and lines are ours). */
export const SCENARIOS: {
	id: Scenario;
	name: string;
	blurb: string;
	tag: (on: readonly string[]) => string;
	without?: string[];
}[] = (
	[
		['newShores', 'New Shores', 'A home island and uncharted islets beyond it.'],
		['archipelago', 'Archipelago', 'Four equal islands — settle wherever you like.'],
		['fogbound', 'Fogbound', 'Mist hides the sea until ships sail into it.'],
		['ashenDivide', 'Ashen Divide', 'Deserts wall off the rich far shore.'],
		['weavers', "Weavers' Isles", 'Settle beside islet looms for cloth (2 cloth = 1 pt).'],
		['lostKin', 'Lost Kin', 'Sail to stranded kin and bring them home (1 pt each).'],
		['greatWorks', 'Great Works', `Build ${STAGES} stages of a wonder on the far shore.`],
		['wolfKeeps', 'Wolf Keeps', `Raid fortified keeps at sea (${WALLS} walls each, 2 pts).`]
	] as const
).map(([id, name, blurb]) => ({
	id,
	name,
	blurb,
	tag: (on: readonly string[]) => scenarioTag(id, on),
	...(SCENARIO_RULES[id].ashfleetOk ? {} : { without: ['ashfleet'] })
}));

export const SCENARIO_NAMES = Object.fromEntries(SCENARIOS.map((s) => [s.id, s.name])) as Record<
	Scenario,
	string
>;

/** How each goal reads at the table: the results row, and a seat's tally in a player row. */
export const GOAL_WORDS: Record<Goal, { label: string; tally: (n: number) => string }> = {
	weavers: { label: 'Cloth', tally: (n) => `${n} cloth` },
	kin: { label: 'Kin home', tally: (n) => `${n} kin home` },
	works: { label: 'Great Works', tally: (n) => `stage ${n}/${STAGES}` },
	keeps: { label: 'Keeps', tally: (n) => `${n} ${n === 1 ? 'keep' : 'keeps'}` }
};
