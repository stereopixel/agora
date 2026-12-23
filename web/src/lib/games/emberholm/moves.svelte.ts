/**
 * Emberholm's moves on the board: the opening, building, the robber (or Tidewild's corsair), free
 * roads, and staging (a tap shows the piece, a second tap or the button sends it). It owns which
 * corners, sides and hexes glow and what a tap on one does; an expansion's controller with a pick in
 * progress (`TableUi.target`) takes the taps instead.
 */
import { untrack } from 'svelte';
import {
	COSTS,
	pickCards,
	type Action,
	type PrivateView,
	type PublicView
} from '#lib/engine/emberholm.js';
import { cue } from '#lib/games/sounds.svelte.js';
import { prefs } from '#lib/prefs.svelte.js';
import { Staged } from '../staged.svelte.js';
import type { AshUi } from './ashfleet/controller.svelte.js';
import type { Ghost } from './Board.types.js';
import { readyGuards } from './marks.js';
import type { TableUi } from './table-ui.js';
import type { TideUi } from './tidewild/controller.svelte.js';
import { placesCity } from './prompt.js';

export type Mode = 'road' | 'settlement' | 'city';
export type Pending = { action: Action; label: string; ghost: Ghost };

export interface MovesGet {
	pub: () => PublicView | null;
	priv: () => PrivateView | null;
	legal: () => Action[];
	me: () => number;
	myTurn: () => boolean;
	busy: () => boolean;
	/** The wide layout, where guards are used from the board (a phone lists them). */
	wide: () => boolean;
	/** A trade is being put together: the board waits. */
	composing: () => boolean;
	/** A phone's list of your guards, opened by tapping one on the board. */
	listGuards: () => void;
	send: (a: Action) => void;
}

const sameSpot = (a: Ghost, b: Ghost) =>
	a.side === b.side && a.corner === b.corner && a.hex === b.hex && a.city === b.city;
const uniq = <T>(xs: T[]) => [...new Set(xs)];

export class Moves {
	readonly pending = new Staged<Pending>(1);
	mode = $state<Mode | null>(null);
	openingCorner = $state<number | null>(null);
	/** A coast side can take a road or a ship: which one a tap places (opening, free routes). */
	seaRoute = $state(false);
	/** The hex the robber goes to while you pick whose card to take. */
	robberHex = $state<number | null>(null);
	/** Ashfleet's and Tidewild's controllers; the one with a pick in progress gets the board's taps. */
	readonly uis: TableUi[];

	constructor(
		private g: MovesGet,
		readonly ash: AshUi,
		readonly tide: TideUi
	) {
		this.uis = [ash, tide];
		let lastPhase = '';
		$effect(() => {
			// Each placement starts with roads.
			void this.phase;
			void g.pub()?.openingStep;
			this.seaRoute = false;
		});
		$effect(() => {
			if (!this.opening) this.openingCorner = null;
		});
		$effect(() => {
			// A move staged for a turn that's over (or a phase that moved on) is dropped.
			if (!g.myTurn()) untrack(() => this.pending.clear());
		});
		$effect(() => {
			const phase = this.phase;
			if (phase !== lastPhase) untrack(() => this.pending.clear());
			lastPhase = phase;
		});
		$effect(() => {
			if (!this.main) this.mode = null;
		});
		$effect(() => {
			// One thing at a time: a build or an expansion's pick.
			if (this.mode) untrack(() => this.only(null));
		});
		$effect(() => {
			if (this.picking) untrack(() => (this.mode = null));
		});
		$effect(() => {
			if (!this.robberMoves.length) this.robberHex = null;
		});
		$effect(() => {
			// A pick or choice for a turn or question that's over is dropped.
			void this.phase;
			if (!g.myTurn() && !ash.ask) untrack(() => ((ash.target = null), (ash.choice = null)));
		});
		$effect(() => {
			// a guard you were looking at is put back when the table moves on
			void this.phase;
			void g.pub()?.turn;
			untrack(() => (ash.picked = null));
		});
		$effect(() => {
			void this.phase;
			if (!g.myTurn()) untrack(() => tide.clear());
		});
	}

	readonly phase = $derived.by(() => this.g.pub()?.phase ?? 'laying');
	readonly main = $derived.by(() => this.phase === 'main' && this.g.myTurn());
	readonly picking = $derived.by(() => this.uis.find((u) => u.target) ?? null);
	/** Answers the fleet or a card asks of you that are made on the board. */
	readonly boardAsk = $derived.by(
		() =>
			!!this.ash.ask && ['pillage', 'retreat', 'surrender', 'recruit'].includes(this.ash.ask.type)
	);
	/**
	 * Your guards, to tap for what they can do: any time the board isn't asking for something else,
	 * even when they can do nothing now (the bar shows their actions faded, and why).
	 */
	readonly guards = $derived.by((): number[] => {
		const { phase } = this;
		if ((phase !== 'main' && phase !== 'roll') || this.g.busy() || this.g.composing()) return [];
		if (this.mode || this.picking || this.boardAsk || this.pending.last) return [];
		const me = this.g.me();
		return (this.ash.view?.guards ?? []).flatMap((x, c) => (x?.owner === me ? [c] : []));
	});
	/** Which of them have something to do now: only these wear a ring at rest. */
	readonly ready = $derived.by((): number[] => {
		const able = readyGuards(this.ash.moves);
		return this.main ? this.guards.filter((c) => able.includes(c)) : [];
	});
	/** Clears every controller's pick but `keep`'s (one pick at a time). */
	only(keep: TableUi | null) {
		for (const u of this.uis) if (u !== keep) u.clear();
	}

	// ---- staging ----

	propose(action: Action, label: string, spot: Omit<Ghost, 'seat'>) {
		const ghost = { ...spot, seat: this.g.me() };
		const cur = this.pending.last;
		if (
			prefs.confirmMoves &&
			!(cur && cur.action.type === action.type && sameSpot(cur.ghost, ghost))
		)
			return (cue('ui.tap'), this.pending.add({ action, label, ghost }));
		this.commit(action);
	}
	commit(action: Action) {
		this.pending.clear();
		this.mode = null;
		this.openingCorner = null;
		this.g.send(action);
	}
	confirmPending() {
		const p = this.pending.last;
		if (p) this.commit(p.action);
	}
	cancelPending() {
		if (this.pending.size) cue('ui.cancel');
		this.pending.clear();
		this.openingCorner = null;
	}

	// ---- the opening ----

	readonly settleMoves = $derived.by(() =>
		this.g.legal().filter((a): a is Extract<Action, { type: 'settle' }> => a.type === 'settle')
	);
	/** T2.2: opening placements with a ship. */
	readonly openingShips = $derived.by(() => this.tide.openingCorners);
	readonly opening = $derived.by(() => this.settleMoves.length > 0 || this.openingShips.length > 0);
	/** The routes an opening settlement on `c` may take: roads, then ships. */
	openingRoutes(c: number) {
		return {
			roads: this.settleMoves.filter((a) => a.corner === c).map((a) => a.side),
			ships: this.tide.openingShips(c)
		};
	}

	// ---- building ----

	targetsFor(m: Mode): number[] {
		const priv = this.g.priv();
		if (!priv) return [];
		return m === 'road'
			? priv.roadSides
			: m === 'settlement'
				? priv.settlementCorners
				: priv.cityCorners;
	}
	build(m: Mode, at: number) {
		const priv = this.g.priv();
		if (!priv) return;
		const pay = pickCards(priv.hand, COSTS[m]);
		if (!pay) return void (this.mode = null);
		if (m === 'road') this.propose({ type: 'road', side: at, pay }, 'Build road', { side: at });
		else
			this.propose({ type: m, corner: at, pay }, `Build ${m}`, { corner: at, city: m === 'city' });
	}
	buy() {
		const priv = this.g.priv();
		const pay = priv && pickCards(priv.hand, COSTS.card);
		if (pay) this.g.send({ type: 'buy', pay });
	}
	startMode(m: Mode) {
		this.pending.clear();
		this.mode = this.mode === m ? null : m;
	}
	/** Stops building and any expansion pick, then starts `keep`'s (a Tidewild move). */
	solo(keep: TableUi | null) {
		this.pending.clear();
		this.mode = null;
		this.only(keep);
	}

	// ---- the robber (or the corsair) ----

	readonly robberMoves = $derived.by(() =>
		this.g.legal().filter((a): a is Extract<Action, { type: 'robber' }> => a.type === 'robber')
	);
	/** T5.1: on a sea hex the corsair moves instead of the robber. */
	atSea(h: number) {
		return this.g.pub()?.terrain[h] === 'sea';
	}
	readonly thiefHexes = $derived.by(() => [
		...new Set(this.robberMoves.map((a) => a.hex)),
		...this.tide.corsairHexes
	]);
	victimsAt(h: number): number[] {
		return this.atSea(h)
			? this.tide.corsairVictims(h)
			: this.robberMoves
					.filter((a) => a.hex === h && a.victim !== null)
					.map((a) => a.victim as number);
	}
	/** Sends the robber (or corsair) to `hex`, taking a card from `victim`. */
	rob(hex: number, victim: number) {
		this.robberHex = null;
		this.commit(this.thief(hex, victim));
	}
	thief(hex: number, victim: number | null): Action {
		return this.atSea(hex)
			? { type: 'tide', act: { type: 'corsair', hex, victim } }
			: { type: 'robber', hex, victim };
	}

	// ---- the board's targets and taps ----

	readonly corners = $derived.by(() => {
		if (this.g.busy()) return [];
		if (this.boardAsk) return this.ash.corners;
		if (this.picking) return this.picking.corners;
		if (this.opening)
			return this.openingCorner === null
				? uniq([...this.settleMoves.map((a) => a.corner), ...this.openingShips])
				: [];
		if (this.main && (this.mode === 'settlement' || this.mode === 'city'))
			return this.targetsFor(this.mode);
		return [];
	});
	readonly sides = $derived.by(() => {
		if (this.g.busy()) return [];
		if (this.picking) return this.picking.sides;
		if (this.opening && this.openingCorner !== null) {
			const r = this.openingRoutes(this.openingCorner);
			return uniq([...r.roads, ...r.ships]);
		}
		if (this.phase === 'roads' && this.g.myTurn())
			return uniq([...(this.g.priv()?.roadSides ?? []), ...this.tide.freeShips]);
		if (this.main && this.mode === 'road') return this.targetsFor('road');
		return [];
	});
	readonly hexes = $derived.by(() =>
		this.g.busy()
			? []
			: this.picking
				? this.picking.hexes
				: this.thiefHexes.length && this.robberHex === null
					? this.thiefHexes
					: []
	);
	/** Whether a tap on `s` places a ship, given the routes it could take. */
	private byShip(s: number, roads: number[], ships: number[]) {
		return ships.includes(s) && (!roads.includes(s) || this.seaRoute);
	}
	private settleOn(corner: number, side: number) {
		const r = this.openingRoutes(corner);
		const pub = this.g.pub();
		const city = !!pub && placesCity(pub);
		if (this.byShip(side, r.roads, r.ships))
			this.propose({ type: 'tide', act: { type: 'settle', corner, side } }, 'Settle here', {
				corner,
				side,
				city,
				piece: 'ship'
			});
		else this.propose({ type: 'settle', corner, side }, 'Settle here', { corner, side, city });
	}
	oncorner(c: number) {
		if (this.boardAsk) return this.ash.oncorner(c);
		if (this.picking) return this.picking.oncorner(c);
		if (this.opening) {
			this.openingCorner = c;
			this.pending.clear();
			const r = this.openingRoutes(c);
			const sides = uniq([...r.roads, ...r.ships]);
			if (sides.length === 1) this.settleOn(c, sides[0]);
		} else if (this.mode === 'settlement' || this.mode === 'city') this.build(this.mode, c);
		else if (this.guards.includes(c)) {
			if (this.g.wide()) this.ash.pick(c);
			else {
				this.ash.spot = c;
				this.g.listGuards();
			}
		}
	}
	onside(s: number) {
		if (this.picking) return this.picking.onside(s);
		if (this.opening && this.openingCorner !== null) this.settleOn(this.openingCorner, s);
		else if (this.phase === 'roads') {
			if (this.byShip(s, this.g.priv()?.roadSides ?? [], this.tide.freeShips))
				this.propose({ type: 'tide', act: { type: 'ship', side: s, pay: [] } }, 'Place ship', {
					side: s,
					piece: 'ship'
				});
			else this.propose({ type: 'road', side: s, pay: [] }, 'Lay road', { side: s });
		} else if (this.mode === 'road') this.build('road', s);
	}
	onhex(h: number) {
		if (this.picking) return this.picking.onhex(h);
		const vs = this.victimsAt(h);
		if (vs.length <= 1)
			this.propose(
				this.thief(h, vs[0] ?? null),
				this.atSea(h) ? 'Move corsair here' : 'Move robber here',
				this.atSea(h) ? { hex: h, piece: 'corsair' } : { hex: h }
			);
		else {
			this.pending.clear();
			this.robberHex = h;
		}
	}
	/** A coast side offers both a road and a ship: the prompt offers the other one. */
	readonly routeChoice = $derived.by(() => {
		if (!this.g.myTurn()) return false;
		if (this.opening && this.openingCorner !== null) {
			const r = this.openingRoutes(this.openingCorner);
			return r.roads.some((x) => r.ships.includes(x));
		}
		return (
			this.phase === 'roads' &&
			(this.g.priv()?.roadSides ?? []).some((x) => this.tide.freeShips.includes(x))
		);
	});
}
