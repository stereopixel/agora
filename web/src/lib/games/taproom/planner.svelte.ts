/**
 * What a Taproom player has in hand at the table: the coaster die looked at, the die (or the place)
 * tapped first, the move waiting for its confirm, and "Collect all" running. What is allowed
 * always comes from the engine's legal moves (`plan.ts`); what is marked, from `marks.ts`.
 */
import { prefs } from '#lib/prefs.svelte.js';
import {
	KIND_NAME,
	TILE_NAME,
	sameSpace,
	type Action,
	type Die,
	type Kind,
	type PublicView,
	type Space,
	type Tile
} from '#lib/engine/taproom.js';
import { RULES, TILE_TEXT, TURN_TRACK, guestOf, tavernOf } from './data.js';
import { marksFor } from './marks.js';
import {
	buyable,
	canPlace,
	diceAt,
	dieFor,
	improveCost,
	nextToCollect,
	ofType,
	upgradesFor,
	worthImproving
} from './plan.js';

/** A move waiting for its confirm: what it is, its button, and where it was pressed. */
export interface Staged {
	/** The bar's headline: "Buy a Server?" */
	text: string;
	/** What it does, under it. */
	sub?: string;
	/** The button: "Pay 4 Thalers". */
	label: string;
	action: Action;
	/** The row, tile or table it belongs to, drawn pressed (`staff:server`, `tile:safe`). */
	from: string;
}

interface Inputs {
	pub: () => PublicView | null;
	legal: () => Action[];
	me: () => number;
	busy: () => boolean;
	/** Something is still being told: "Collect all" waits for it. */
	telling: () => boolean;
	play: (a: Action) => Promise<unknown> | void;
}

export class Planner {
	/** A loose die picked up, waiting for its place. */
	die = $state<number | null>(null);
	/** A place tapped first, waiting for its die. */
	aim = $state<Space | null>(null);
	/** The coaster die looked at, waiting for Take. */
	pick = $state<number | null>(null);
	staged = $state<Staged | null>(null);
	/** Two ways to pay for the same improvement (T5.3). */
	ways = $state<Staged[] | null>(null);
	collecting = $state(false);
	/** While serving: placed dice may still change places (T2, phase E). */
	moving = $state(false);
	/** "Collect all" stopped once for these this turn: it doesn't stop twice. */
	#asked = false;

	constructor(private o: Inputs) {
		$effect(() => {
			if (!this.collecting || !this.myMove || this.o.telling()) return;
			const p = this.mine;
			const next = p && nextToCollect(this.legal, p);
			if (!p || !next || p.denied > 0) {
				this.collecting = false;
				return;
			}
			if (!this.#asked && worthImproving(this.legal, p).length) {
				this.#asked = true;
				this.collecting = false;
				return;
			}
			void this.o.play({ type: 'remove', die: next.id });
		});
	}

	get legal(): Action[] {
		return this.o.legal();
	}
	get myMove(): boolean {
		return this.legal.length > 0 && !this.o.busy();
	}
	get mine() {
		const pub = this.o.pub();
		return pub ? (pub.players[this.o.me()] ?? null) : null;
	}
	get phase() {
		return this.o.pub()?.phase ?? null;
	}
	/** Taps put dice down and pick them up: planning, or moving them while serving. */
	get placing(): boolean {
		return this.phase === 'plan' || (this.phase === 'serve' && this.moving);
	}
	/** Dice are down that you could still move before collecting them. */
	get canMove(): boolean {
		return this.myMove && this.phase === 'serve' && !!this.mine?.dice.length;
	}
	/** You're serving and free to spend. */
	get spending(): boolean {
		return this.myMove && this.phase === 'serve' && !this.collecting && !this.mine?.denied;
	}
	get marks() {
		const pub = this.o.pub();
		return marksFor(
			pub ?? ({ players: [] } as unknown as PublicView),
			this.o.me(),
			this.myMove ? this.legal : [],
			{ die: this.die, aim: this.aim, pick: this.pick }
		);
	}
	/** Tiles worth improving before the dice on them are collected. */
	get improveFirst(): Tile[] {
		return this.spending && this.mine ? worthImproving(this.legal, this.mine) : [];
	}

	clear() {
		this.die = null;
		this.aim = null;
		this.pick = null;
		this.staged = null;
		this.ways = null;
	}
	/** A new phase or evening: nothing in hand, nothing asked. */
	reset() {
		this.clear();
		this.collecting = false;
		this.moving = false;
		this.#asked = false;
	}

	send(a: Action) {
		this.clear();
		void this.o.play(a);
	}
	private stage(s: Staged) {
		if (this.staged?.from === s.from && this.staged.label === s.label) return this.cancel();
		if (!prefs.confirmMoves) return this.send(s.action);
		this.clear();
		this.staged = s;
	}
	confirm() {
		if (this.staged) this.send(this.staged.action);
	}
	cancel() {
		this.staged = null;
		this.ways = null;
	}

	// ---- dice ----------------------------------------------------------------------------

	tapCoaster(i: number) {
		if (this.myMove) this.pick = this.pick === i ? null : i;
	}
	take() {
		if (this.pick !== null) this.send({ type: 'pick', index: this.pick });
	}
	tapDie(d: Die) {
		if (!this.myMove || (this.phase !== 'plan' && this.phase !== 'serve')) return;
		const aim = this.aim;
		if (aim && canPlace(this.legal, d.id, aim)) return this.place(d.id, aim);
		this.aim = null;
		this.die = this.die === d.id ? null : d.id;
	}
	private place(die: number, space: Space) {
		this.clear();
		void this.o.play({ type: 'place', die, space });
	}

	/** A table or a tile that takes dice: puts the die down, takes it back, or collects it. */
	tapSpace(space: Space) {
		const p = this.mine;
		if (!this.myMove || !p) return;
		if (this.placing || this.die !== null) {
			if (this.die !== null && canPlace(this.legal, this.die, space))
				return this.place(this.die, space);
			const there = diceAt(p, space).at(-1);
			const many = space.type === 'brewer' || space.type === 'monk';
			const fit = this.die === null ? dieFor(this.legal, p, space) : null;
			// a place for many dice takes another before it gives one back
			if (fit && (!there || many)) return this.place(fit.id, space);
			if (there) return this.send({ type: 'unplace', die: there.id });
			this.die = null;
			const again = this.aim && sameSpace(this.aim, space);
			const any = ofType(this.legal, 'place').some((a) => sameSpace(a.space, space));
			this.aim = again || !any ? null : space;
			return;
		}
		if (this.phase !== 'serve') return;
		if (space.type === 'table' && ofType(this.legal, 'deny').some((a) => a.table === space.index)) {
			return this.stage({
				text: 'Send this guest away for good?',
				sub: 'The card leaves your deck, and its points with it.',
				label: 'Send away',
				action: { type: 'deny', table: space.index },
				from: `table:${space.index}`
			});
		}
		const there = diceAt(p, space)[0];
		if (there && ofType(this.legal, 'remove').some((a) => a.die === there.id))
			this.send({ type: 'remove', die: there.id });
	}

	collectAll() {
		this.clear();
		this.moving = false;
		this.collecting = true;
	}

	// ---- spending ------------------------------------------------------------------------

	buy(kind: Kind) {
		if (!this.spending || !buyable(this.legal).includes(kind)) return;
		this.stage({
			text: `Buy a ${KIND_NAME[kind]}?`,
			sub: 'On top of your deck: you draw it next.',
			label: `Pay ${tavernOf(kind).cost} Thalers`,
			action: { type: 'buy', kind },
			from: `staff:${kind}`
		});
	}

	recruit(card: number, face: number | null) {
		if (!this.spending || !ofType(this.legal, 'recruit').some((a) => a.card === card)) return;
		this.stage({
			text: 'Win them over?',
			sub: 'On top of your deck: they visit next.',
			label: `Pay ${guestOf(face)?.cost ?? ''} Beer`,
			action: { type: 'recruit', card },
			from: `guest:${card}`
		});
	}

	nobles(count: number) {
		if (!this.spending || !ofType(this.legal, 'nobles').some((a) => a.count === count)) return;
		this.stage({
			text: count === 1 ? 'Win over a Noble?' : `Win over ${count} Nobles?`,
			sub: `${count * RULES.noble.vp} points, on top of your deck.`,
			label: `Pay ${RULES.nobleCosts[count - 1]} Beer`,
			action: { type: 'nobles', count },
			from: `noble:${count}`
		});
	}

	useCounter() {
		if (!this.spending || !ofType(this.legal, 'counter').length) return;
		this.stage({
			text: 'Move 1 space along the Monastery?',
			sub: 'One of your Counter Guests leaves.',
			label: 'Use a Counter Guest',
			action: { type: 'counter' },
			from: 'counter'
		});
	}

	improve(tile: Tile) {
		const from = `tile:${tile}`;
		if (this.staged?.from === from || this.ways?.[0].from === from) return this.cancel();
		const gain = TILE_TEXT[tile].better;
		if (this.phase === 'bonus') {
			if (!ofType(this.legal, 'freeUpgrade').some((a) => a.tile === tile)) return;
			return this.stage({
				text: `Improve the ${TILE_NAME[tile]} for free?`,
				sub: `${gain}.`,
				label: 'Improve it',
				action: { type: 'freeUpgrade', tile },
				from
			});
		}
		if (!this.spending) return;
		const ways = upgradesFor(this.legal, tile).map((action): Staged => {
			const cost = improveCost(tile, action.returns);
			return {
				text: `Improve the ${TILE_NAME[tile]}?`,
				sub: `${gain}, and a Noble (${RULES.noble.vp} points) joins your deck.`,
				label: action.returns
					? `Pay ${cost}, give back ${action.returns} card${action.returns > 1 ? 's' : ''}`
					: `Pay ${cost} Thalers`,
				action,
				from
			};
		});
		if (ways.length === 1) this.stage(ways[0]);
		else if (ways.length) {
			this.clear();
			this.ways = ways;
		}
	}

	/** Evening 2, 3, 5 or 7's choice. */
	choose(option: number) {
		const text = TURN_TRACK[(this.o.pub()?.turn ?? 1) - 1]?.options?.[option];
		if (!text || !this.myMove) return;
		this.stage({
			text: `${text}?`,
			sub: TURN_TRACK[(this.o.pub()?.turn ?? 1) - 1].why?.[option],
			label: 'Take it',
			action: { type: 'choose', option },
			from: `bonus:${option}`
		});
	}
}
