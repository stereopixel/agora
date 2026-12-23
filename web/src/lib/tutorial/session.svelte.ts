import { untrack } from 'svelte';
import { createScriptedEngine, type ScriptedEngine, type Snapshot } from '#lib/engine/index.js';
import type { RoomState } from '#lib/protocol/room.js';
import { toast } from '#lib/design/toast.svelte.js';
import type { TutorialBridge } from './context.svelte.js';
import type { StepContext, TutorialDef, TutorialGuard, TutorialStep } from './types.js';

const BOT_DELAY_MS = 650;
/** How long an observe step waits for the table to start the story its update tells. */
const SETTLE_MS = 350;
const DONE_KEY = 'agora.tutorials.done';

export function completedTutorials(): Set<string> {
	try {
		const raw = localStorage.getItem(DONE_KEY);
		const arr = raw ? (JSON.parse(raw) as unknown) : [];
		return new Set(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === 'string') : []);
	} catch {
		return new Set();
	}
}

export function markTutorialDone(id: string): void {
	try {
		const done = completedTutorials();
		done.add(id);
		localStorage.setItem(DONE_KEY, JSON.stringify([...done]));
	} catch {
		// Private browsing or storage unavailable.
	}
}

/**
 * Drives a single scripted tutorial: owns the WASM `ScriptedEngine`, exposes a standard
 * `RoomState` for any existing game `<Table>`, schedules scripted opponent turns, and advances
 * the step state machine + Goal Tracker.
 */
export class TutorialSession<Pub = unknown, Priv = unknown, Act = unknown, Draft = unknown> {
	private engine: ScriptedEngine | null = null;
	private botTimer: ReturnType<typeof setTimeout> | undefined;
	private lastNudgeAt = 0;
	private appliedActions: { seat: number; action: unknown }[] = [];
	private history: { stepIndex: number; ply: number; goalsVisible: boolean }[] = [];
	private stepPly = 0;
	private settleTimer: ReturnType<typeof setTimeout> | undefined;
	/** The table reports its stories (`reportStory`): observe steps and bots wait for them. */
	private storyAware = false;

	snap = $state.raw<Snapshot<Pub, Priv, Act> | null>(null);
	stepIndex = $state(0);
	ply = $state(0);
	draft = $state.raw<Draft | null>(null);
	goalsVisible = $state(false);
	finished = $state(false);
	/** A story is playing on the table (docs/motion.md): the card steps aside, nothing moves on. */
	storyPlaying = $state(false);

	readonly me: number;
	readonly playerName: string;
	readonly bridge: TutorialBridge;

	constructor(
		readonly def: TutorialDef<Pub, Priv, Act, Draft>,
		playerName = 'You'
	) {
		this.me = def.humanSeat ?? 0;
		this.playerName = playerName || 'You';
		const session = this;
		this.bridge = {
			active: true,
			get guard() {
				return this.interactive
					? ((session.step?.guard as TutorialGuard | undefined) ?? null)
					: null;
			},
			get interactive() {
				return session.step?.kind === 'action';
			},
			get focus() {
				return session.step?.focus ?? null;
			},
			get target() {
				return session.target;
			},
			reportDraft: (draft: unknown) => {
				session.setDraft(draft as Draft | null);
			},
			nudge: (message?: string) => {
				session.nudge(message);
			},
			catchUp: () => session.catchUp(),
			reportStory: (playing: boolean) => {
				session.setStory(playing);
			}
		};
		this.start();
	}

	start() {
		this.cleanup();
		this.engine = createScriptedEngine(
			this.def.game,
			{ seats: this.def.seats, config: this.def.config },
			this.def.script
		);
		this.appliedActions = [];
		this.history = [];
		this.stepPly = 0;
		this.ply = 0;
		this.stepIndex = 0;
		this.draft = null;
		this.goalsVisible = !!this.def.steps[0]?.showGoals;
		this.finished = false;
		this.refresh();
		this.scheduleBotIfNeeded();
	}

	restart() {
		this.start();
	}

	destroy() {
		this.cleanup();
	}

	private cleanup() {
		clearTimeout(this.botTimer);
		this.botTimer = undefined;
		clearTimeout(this.settleTimer);
		this.settleTimer = undefined;
		this.engine?.free();
		this.engine = null;
	}

	private refresh() {
		if (!this.engine) return;
		const next = this.engine.snapshot(this.me) as Snapshot<Pub, Priv, Act>;
		this.snap = next;
		if (next.stage.kind === 'done' && !this.finished) {
			this.finished = true;
			markTutorialDone(this.def.id);
		}
	}

	/** Current instructional step, or null once all steps have completed. */
	get step(): TutorialStep<Pub, Priv, Act, Draft> | null {
		return this.def.steps[this.stepIndex] ?? null;
	}

	/** Live context passed to step predicates and target resolvers. */
	get ctx(): StepContext<Pub, Priv, Draft> | null {
		if (!this.snap?.public) return null;
		return {
			pub: this.snap.public,
			priv: this.snap.private,
			snap: this.snap as Snapshot<Pub, Priv, unknown>,
			draft: this.draft,
			me: this.me,
			ply: this.ply
		};
	}

	/** Resolved `data-tut` target id for the active step. */
	get target(): string | null {
		const s = this.step;
		if (!s?.target) return null;
		if (typeof s.target === 'string') return s.target;
		const c = this.ctx;
		return c ? s.target(c) : null;
	}

	/** Live Goal Tracker items evaluated against the real engine's public view. */
	get goals() {
		const pub = this.snap?.public;
		return this.def.goals.map((g) => {
			const status = pub ? g.progress(pub, this.me) : { done: false };
			return { id: g.id, label: g.label, ...status };
		});
	}

	/** Synthetic `RoomState` compatible with every game's `<TableProps>`. */
	rs = $derived.by((): RoomState => {
		const players = Array.from({ length: this.def.seats }, (_, seat) => {
			const isHuman = seat === this.me;
			const botIdx = seat < this.me ? seat : seat - 1;
			return {
				seat,
				name: isHuman ? this.playerName : (this.def.botNames[botIdx] ?? `Bot ${seat}`),
				token: '',
				bot: !isHuman,
				online: true
			};
		});
		return {
			phase: 'playing',
			awaiting: null,
			paused: false,
			code: 'TUTOR',
			isHost: true,
			epoch: 0,
			hostSeat: this.me,
			seat: this.me,
			room: {
				code: 'TUTOR',
				id: 'tutorial',
				game: this.def.game,
				seats: this.def.seats,
				config: this.def.config
			},
			players,
			snapshot: this.snap,
			busy: false,
			message: null,
			refusal: null,
			private: false,
			locked: false,
			mesh: [],
			deposed: [],
			badges: Array.from({ length: this.def.seats }, () => null),
			looks: Array.from({ length: this.def.seats }, () => []),
			trace: []
		};
	});

	private setDraft(draft: Draft | null) {
		untrack(() => {
			this.draft = draft;
			this.checkAdvance();
		});
	}

	/**
	 * The table's story started or ended. When one ends, an observe step waiting on it may finish
	 * and a scripted opponent may move.
	 */
	setStory(playing: boolean) {
		untrack(() => {
			this.storyAware = true;
			if (this.storyPlaying === playing) return;
			this.storyPlaying = playing;
			if (!playing) {
				this.checkAdvance();
				this.scheduleBotIfNeeded();
			}
		});
	}

	nudge(message?: string) {
		const now = Date.now();
		if (now - this.lastNudgeAt < 1200) return;
		this.lastNudgeAt = now;
		const text =
			message ?? this.step?.guard?.nudge ?? 'Follow the highlighted instruction to continue.';
		toast(text, 'info', 2600);
	}

	/** Whether there is a previous interactive/explanation step to step back to. */
	get canBack(): boolean {
		return (
			this.stepIndex > 0 &&
			this.history.some((h) => this.def.steps[h.stepIndex]?.kind !== 'observe')
		);
	}

	/** Steps back to the previous non-observe step, deterministically replaying the engine if needed. */
	back() {
		clearTimeout(this.botTimer);
		this.botTimer = undefined;
		clearTimeout(this.settleTimer);
		this.settleTimer = undefined;
		let target: { stepIndex: number; ply: number; goalsVisible: boolean } | undefined;
		while (this.history.length) {
			const h = this.history.pop()!;
			if (this.def.steps[h.stepIndex]?.kind !== 'observe') {
				target = h;
				break;
			}
		}
		if (!target) return;
		if (target.ply < this.ply) {
			const replay = this.appliedActions.slice(0, target.ply);
			this.cleanup();
			this.engine = createScriptedEngine(
				this.def.game,
				{ seats: this.def.seats, config: this.def.config },
				this.def.script
			);
			for (const a of replay) {
				this.engine.act(a.seat, a.action);
			}
			this.appliedActions = replay;
			this.ply = target.ply;
			this.finished = false;
			this.refresh();
		}
		this.stepIndex = target.stepIndex;
		this.stepPly = target.ply;
		this.goalsVisible = target.goalsVisible;
		this.draft = null;
		this.scheduleBotIfNeeded();
	}

	/** Advances from an `explain` step when the learner clicks Next / Got it. */
	next() {
		if (this.step?.kind !== 'explain') return;
		this.advance();
	}

	/** Human player's action handler passed as `act` to `<ui.Table>`. */
	act = async (action: Act): Promise<void> => {
		if (!this.engine) return;
		this.catchUp();
		const step = this.step;
		if (!step || step.kind !== 'action') {
			this.nudge();
			return;
		}
		if (step.guard?.allowAction && !step.guard.allowAction(action)) {
			this.nudge();
			return;
		}
		this.engine.act(this.me, action);
		this.appliedActions.push({ seat: this.me, action });
		this.ply += 1;
		this.draft = null;
		this.refresh();
		this.checkAdvance();
		this.scheduleBotIfNeeded();
	};

	/**
	 * What an observe step watched is done and it is only waiting out its last moment: the table
	 * already asks for the next thing, so a tap on it ends the wait instead of being refused.
	 */
	catchUp() {
		if (this.settleTimer === undefined || this.storyPlaying) return;
		clearTimeout(this.settleTimer);
		this.settleTimer = undefined;
		untrack(() => {
			this.advance();
			this.checkAdvance();
		});
	}

	private checkAdvance() {
		// Advance through any consecutive steps whose predicate is already satisfied.
		let guard = 0;
		while (guard++ < 16) {
			const s = this.step;
			const c = this.ctx;
			if (!s || !c || s.kind === 'explain' || !s.completeWhen) break;
			if (!s.completeWhen(c)) break;
			if (s.kind === 'observe' && this.storyAware) {
				// what it watches is told as a story: wait for the table to start it, then for its end
				if (this.storyPlaying) break;
				if (this.settleTimer === undefined) {
					this.settleTimer = setTimeout(() => {
						this.settleTimer = undefined;
						untrack(() => {
							if (this.storyPlaying || this.step !== s) return;
							this.advance();
							this.checkAdvance();
						});
					}, SETTLE_MS);
				}
				break;
			}
			this.advance();
		}
	}

	private advance() {
		if (this.stepIndex < this.def.steps.length) {
			this.history.push({
				stepIndex: this.stepIndex,
				ply: this.stepPly,
				goalsVisible: this.goalsVisible
			});
			this.stepIndex += 1;
			this.stepPly = this.ply;
			const nextStep = this.step;
			// a tutorial may stop before its game ends: it's done once its last step is
			if (!nextStep && !this.finished) {
				this.finished = true;
				markTutorialDone(this.def.id);
			}
			if (nextStep?.showGoals) this.goalsVisible = true;
			this.scheduleBotIfNeeded();
		}
	}

	private scheduleBotIfNeeded() {
		clearTimeout(this.botTimer);
		this.botTimer = undefined;
		if (!this.engine || this.finished) return;
		// Pause scripted opponent moves while the learner is reading an explanation card, or a story plays.
		if (this.step?.kind === 'explain' || this.storyPlaying) return;
		const move = this.def.botMoves.find((m) => m.ply === this.ply);
		if (!move) return;
		this.botTimer = setTimeout(() => {
			untrack(() => {
				if (!this.engine || this.finished) return;
				if (this.step?.kind === 'explain' || this.storyPlaying) return;
				const current = this.def.botMoves.find((m) => m.ply === this.ply);
				if (!current) return;
				this.engine.act(current.seat, current.action);
				this.appliedActions.push({ seat: current.seat, action: current.action });
				this.ply += 1;
				this.refresh();
				this.checkAdvance();
				this.scheduleBotIfNeeded();
			});
		}, BOT_DELAY_MS);
	}
}
