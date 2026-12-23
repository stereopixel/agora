/** What you have planned and picked on your turn, before any of it is sent. */
import type { Action, CardView, EdictAdd, Move, Played } from '#lib/engine/briarwood.js';
import type { Plan } from '../targets.js';
import type { PileTab } from '../piles.js';
import type { Mode } from '../table.types.js';

export class PlanState {
	mode = $state<Mode | null>(null);
	/** A move's origin, picked first. */
	from = $state<number | null>(null);
	/** A march's moves so far (R6.5.2: up to two). */
	moves = $state<Move[]>([]);
	draft = $state<Action | null>(null);
	/** Overtime: the mill's glade, before its card. */
	mill = $state<number | null>(null);
	/** Hand cards picked (a discard, the two to put back, after-roll effects). */
	picks = $state<number[]>([]);
	/** The Edict being added to (R7.4.2), and a card waiting for its column. */
	edictPlan = $state<EdictAdd[]>([]);
	edictCard = $state<Played | null>(null);
	/** Items being picked in the satchel, and how many hits allied warriors take instead. */
	itemPicks = $state<number[]>([]);
	allyHits = $state(0);
	/** The mills picked for Dawn's timber, when it runs short; null for the first way offered. */
	timber = $state<number[] | null>(null);
	/** Whether you tapped the mode (rather than the step starting in it). */
	chose = $state(false);
	/** A glade tapped with no action in hand: what could be done there is offered. */
	at = $state<number | null>(null);
	/** A card of yours tapped that could do several things: which one is asked. */
	waiting = $state<number | null>(null);
	/** The revealed card a ritual is being made with, once picked (RV10.5). */
	rite = $state<number | null>(null);
	/** One thing pressed that stands for several actions (a minister, a torch): which one is asked. */
	which = $state<{ title: string; ids: string[] } | null>(null);
	/** A card opened to be read. */
	reading = $state<CardView | null>(null);
	/** The shared pile being looked through. */
	pileTab = $state<PileTab | null>(null);

	/** Drops the plan; what you have open to look at stays open. */
	clear = () => {
		this.mode = null;
		this.from = null;
		this.moves = [];
		this.draft = null;
		this.mill = null;
		this.picks = [];
		this.edictPlan = [];
		this.edictCard = null;
		this.itemPicks = [];
		this.allyHits = 0;
		this.timber = null;
		this.chose = false;
		this.at = null;
		this.waiting = null;
		this.rite = null;
		this.which = null;
	};

	get plan(): Plan {
		return {
			mode: this.mode,
			from: this.from,
			moves: this.moves,
			mill: this.mill,
			draft: this.draft
		};
	}

	apply(next: Partial<Plan>) {
		if ('mode' in next) this.mode = next.mode ?? null;
		if ('from' in next) this.from = next.from ?? null;
		if (next.moves) this.moves = next.moves;
		if ('mill' in next) this.mill = next.mill ?? null;
		if ('draft' in next) this.draft = next.draft ?? null;
	}
}
