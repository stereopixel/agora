/** The plan, seen from your seat: the snapshot's parts a plan is made from, and sending it. */
import type { Action, CardView, PrivateView, PublicView } from '#lib/engine/briarwood.js';
import { PlanState } from './state.svelte.js';

export interface Env {
	pub: PublicView | null;
	priv: PrivateView | null;
	legal: Action[];
	me: number;
	busy: boolean;
	/** Room for longer headlines. */
	wide: boolean;
	/** Moves wait for your confirm (a setting). */
	confirms: boolean;
	name: (seat: number) => string;
	play: (a: Action) => Promise<unknown>;
}

export class Seated extends PlanState {
	readonly env: () => Env;

	constructor(env: () => Env) {
		super();
		this.env = env;
	}

	// ---- the table -------------------------------------------------------------------------------

	get pub() {
		return this.env().pub;
	}
	get legal() {
		return this.env().legal;
	}
	get me() {
		return this.env().me;
	}
	get busy() {
		return this.env().busy;
	}
	get myTurn() {
		return this.legal.length > 0 && !this.busy;
	}
	get faction() {
		return this.pub?.players[this.me]?.faction ?? null;
	}
	get hand(): CardView[] {
		return this.env().priv?.hand ?? [];
	}
	/** The Alliance's supporters. */
	get pile(): CardView[] {
		return this.env().priv?.supporters ?? [];
	}
	get myPrompt() {
		const p = this.pub?.prompts[0];
		return p && p.seat === this.me ? p : null;
	}
	get turn() {
		return this.pub?.turn ?? null;
	}
	get stage() {
		return this.turn?.seat === this.me ? this.turn.stage : null;
	}
	get setup() {
		const phase = this.pub?.phase;
		return phase?.type === 'setup' ? phase.step : null;
	}

	send = async (a: Action) => {
		this.clear();
		await this.env().play(a);
	};
}
