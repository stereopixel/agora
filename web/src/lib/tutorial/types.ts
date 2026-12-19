import type { GameId, ScriptedData, Snapshot } from '#lib/engine/index.js';

/** Metadata shown on game cards, GameSheet, and Rules pages. */
export interface TutorialMeta {
	id: string;
	game: GameId;
	title: string;
	summary: string;
	/** Rough duration label, e.g. "5 min". */
	duration: string;
	/** Optional badge shown on multi-tutorial pickers (e.g. "Start here"). */
	tag?: string;
}

/**
 * What the player is allowed to interact with during a strict `action` step.
 * Game-specific keys (like `space`, `rot`, `spot`) are interpreted by the game's UI hooks;
 * `allowAction` validates the committed engine action before sending it to WASM.
 */
export interface TutorialGuard<Act = unknown> {
	/** Game-specific UI filter (e.g. Marchwall: `{ space, rot, spot, requireDeploy }`). */
	ui?: Record<string, unknown>;
	/** Returns true if `action` matches what this step expects. */
	allowAction?: (action: Act) => boolean;
	/** Short gentle nudge shown if the player taps something outside the guided play. */
	nudge?: string;
}

/** Context passed to step predicates (`completeWhen`). */
export interface StepContext<Pub = unknown, Priv = unknown, Draft = unknown> {
	pub: Pub;
	priv: Priv | null;
	snap: Snapshot<Pub, Priv, unknown>;
	/** Sub-turn UI state reported by the game table (e.g. Marchwall draft space/rot/spot). */
	draft: Draft | null;
	me: number;
	/** Total committed engine actions so far (human + scripted bots). */
	ply: number;
}

export type StepKind = 'explain' | 'action' | 'observe';

export interface TutorialStep<Pub = unknown, Priv = unknown, Act = unknown, Draft = unknown> {
	id: string;
	kind: StepKind;
	/** Concise headline on the CoachCard. */
	title: string;
	/** Plain-English explanation of the rule and why this move works. */
	body: string;
	/** Optional short rule badge (e.g. "2 pts / tile + 2 pts / banner"). */
	badge?: string;
	/**
	 * `data-tut` target id to spotlight (or function computing it from live state).
	 * Omit for a centered/floating explanation with no spotlight cutout.
	 */
	target?: string | ((ctx: StepContext<Pub, Priv, Draft>) => string | null);
	/** Optional board focus coordinates (e.g. `{ x, y }` for Marchwall's camera). */
	focus?: { x: number; y: number } | null;
	/** Strict guard active during `action` steps. */
	guard?: TutorialGuard<Act>;
	/**
	 * Show the Goal Tracker plate from this step onward (typically the closing stretch
	 * of the tutorial so the learner sees how final plays achieve victory).
	 */
	showGoals?: boolean;
	/** Label for the `explain` advance button (default: "Next" or "Got it"). */
	nextLabel?: string;
	/**
	 * For `action` and `observe` steps: returns true once the step's play or observation
	 * is complete and the tutorial should advance.
	 */
	completeWhen?: (ctx: StepContext<Pub, Priv, Draft>) => boolean;
}

export interface TutorialGoal<Pub = unknown> {
	id: string;
	label: string;
	/** Live status derived from the real engine's public view. */
	progress: (pub: Pub, me: number) => { done: boolean; detail?: string };
}

export interface BotMove<Act = unknown> {
	/** 0-based committed action count (ply) at which this scripted opponent move fires. */
	ply: number;
	seat: number;
	action: Act;
}

export type CoachDock = 'top-left' | 'bottom-left' | 'bottom-right';
export type GoalsDock = 'top-right' | 'mid-right' | 'bottom-right';

/** Complete definition of one playable, scripted tutorial. */
export interface TutorialDef<
	Pub = unknown,
	Priv = unknown,
	Act = unknown,
	Draft = unknown
> extends TutorialMeta {
	seats: number;
	/** Seat played by the learner (usually 0). */
	humanSeat?: number;
	/** Names of opponent seats (indexed by seat order excluding humanSeat). */
	botNames: string[];
	/**
	 * Optional fixed dock overrides for games with side rails (like Emberholm) so `CoachCard`
	 * and `GoalTracker` never cover your hand, ActionBar, or opponent panels.
	 */
	dock?: { coach?: CoachDock; goals?: GoalsDock };
	/** Game config passed to `ScriptedTable` (e.g. `{ farmers: true, pileSize: 14 }`). */
	config: Record<string, unknown>;
	/** Predetermined deck shuffles and random rolls for `ScriptedTable`. */
	script: ScriptedData;
	/** Predetermined opponent actions, keyed by ply. */
	botMoves: BotMove<Act>[];
	/** Ordered instructional steps from intro through final scoring. */
	steps: TutorialStep<Pub, Priv, Act, Draft>[];
	/** Objectives tracked by the Goal Tracker during the closing stretch. */
	goals: TutorialGoal<Pub>[];
	/** Summary bullets shown on the Tutorial Complete screen. */
	learned: string[];
}
