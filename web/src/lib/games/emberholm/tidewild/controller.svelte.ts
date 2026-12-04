/**
 * Tidewild's part of the Emberholm table (T3, T5, T16, T17): building a ship, moving one, sea
 * routes in the opening and among free routes, the corsair, a stage of the works and a raid. It implements the table's `TableUi`: while
 * it has a `target` the board shows its sides and taps come here.
 *
 * Like Ashfleet's controller it only ever sends moves the engine listed as legal, so a stale tap
 * is refused, never half-applied.
 */
import type { Action, PrivateView, PublicView } from '#lib/engine/emberholm.js';
import { affords, pickCards } from '#lib/engine/emberholm.js';
import { RAID_COST, SHIP_COST, STAGE_COST, type TideAction } from '#lib/engine/tidewild.js';
import type { Ghost } from '../Board.types.js';
import type { TableUi } from '../table-ui.js';

/** A board pick in progress. */
export type Target = { kind: 'ship' } | { kind: 'move'; from: number | null } | { kind: 'raid' };

type Get = {
	pub: () => PublicView | null;
	priv: () => PrivateView | null;
	legal: () => Action[];
	me: () => number;
	/** Stages a move with its piece drawn where it would go (sent on a second tap). */
	propose: (a: Action, label: string, ghost: Omit<Ghost, 'seat'>) => void;
};

const tide = (act: TideAction): Action => ({ type: 'tide', act });

export class TideUi implements TableUi {
	target = $state<Target | null>(null);

	constructor(private g: Get) {}

	get view() {
		return this.g.pub()?.tidewild ?? null;
	}
	/** Tidewild moves the engine lists for this seat. */
	get moves(): TideAction[] {
		return this.g.legal().flatMap((a) => (a.type === 'tide' ? [a.act] : []));
	}
	private of<T extends TideAction['type']>(type: T) {
		return this.moves.filter((a): a is Extract<TideAction, { type: T }> => a.type === type);
	}

	clear() {
		this.target = null;
	}

	// ---- what the build bar offers -----------------------------------------------------------

	/** Sides a ship may go on now (cost aside). */
	get shipSides(): number[] {
		return this.g.priv()?.tidewild?.shipSides ?? [];
	}
	/** A ship can be built now, paid for. */
	get canShip(): boolean {
		const p = this.g.priv();
		return (
			this.g.pub()?.phase === 'main' &&
			!!p &&
			affords(p.counts, SHIP_COST) &&
			this.shipSides.length > 0
		);
	}
	/** Ships that may move this turn. */
	get movable(): number[] {
		return [...new Set((this.g.priv()?.tidewild?.moves ?? []).map(([from]) => from))];
	}
	/** Free routes (T3.7): a ship may be one of them. */
	get freeShips(): number[] {
		return this.of('ship')
			.filter((a) => a.pay.length === 0)
			.map((a) => a.side);
	}

	/** T16: a stage of the works can be built now, paid for. */
	get canWork(): boolean {
		return this.of('work').length > 0;
	}
	/** T17: keeps that can be raided now, paid for. */
	get raidHexes(): number[] {
		return this.of('raid').map((a) => a.hex);
	}

	/** T16: stages the works with a second tap (the engine picks nothing: we pay). */
	work() {
		const priv = this.g.priv();
		const pay = priv && pickCards(priv.hand, STAGE_COST);
		if (pay) this.g.propose(tide({ type: 'work', pay }), 'Build stage', { piece: 'stage' });
	}
	raid() {
		this.target = this.target?.kind === 'raid' ? null : { kind: 'raid' };
	}

	ship() {
		this.target = this.target?.kind === 'ship' ? null : { kind: 'ship' };
	}
	move() {
		this.target = this.target?.kind === 'move' ? null : { kind: 'move', from: null };
	}

	// ---- the board ---------------------------------------------------------------------------

	readonly corners: number[] = [];

	get sides(): number[] {
		const t = this.target;
		if (!t || t.kind === 'raid') return [];
		if (t.kind === 'ship') return this.g.pub()?.phase === 'roads' ? this.freeShips : this.shipSides;
		const moves = this.g.priv()?.tidewild?.moves ?? [];
		return t.from === null
			? this.movable
			: moves.filter(([from]) => from === t.from).map(([, to]) => to);
	}

	get hexes(): number[] {
		return this.target?.kind === 'raid' ? this.raidHexes : [];
	}

	oncorner() {}
	onhex(h: number) {
		if (this.target?.kind !== 'raid') return;
		const priv = this.g.priv();
		const pay = priv && pickCards(priv.hand, RAID_COST);
		if (!pay) return this.clear();
		this.g.propose(tide({ type: 'raid', hex: h, pay }), 'Raid this keep', {
			hex: h,
			piece: 'raid'
		});
	}

	onside(s: number) {
		const t = this.target;
		if (!t || t.kind === 'raid') return;
		if (t.kind === 'move') {
			if (t.from === null || this.movable.includes(s))
				return void (this.target = { kind: 'move', from: s });
			this.g.propose(tide({ type: 'move', from: t.from, to: s }), 'Sail here', {
				side: s,
				piece: 'ship'
			});
			return;
		}
		if (this.g.pub()?.phase === 'roads')
			return this.g.propose(tide({ type: 'ship', side: s, pay: [] }), 'Place ship', {
				side: s,
				piece: 'ship'
			});
		const priv = this.g.priv();
		const pay = priv && pickCards(priv.hand, SHIP_COST);
		if (!pay) return this.clear();
		this.g.propose(tide({ type: 'ship', side: s, pay }), 'Build ship', { side: s, piece: 'ship' });
	}

	// ---- the opening (T2.2) ------------------------------------------------------------------

	/** Opening placements with a ship from `corner`. */
	openingShips(corner: number): number[] {
		return this.of('settle')
			.filter((a) => a.corner === corner)
			.map((a) => a.side);
	}
	/** Corners where an opening settlement may go with a ship. */
	get openingCorners(): number[] {
		return [...new Set(this.of('settle').map((a) => a.corner))];
	}

	// ---- the corsair (T5) --------------------------------------------------------------------

	/** Sea hexes the corsair may move to now. */
	get corsairHexes(): number[] {
		return [...new Set(this.of('corsair').map((a) => a.hex))];
	}
	/** Whom the corsair could rob from `hex`. */
	corsairVictims(hex: number): number[] {
		return this.of('corsair')
			.filter((a) => a.hex === hex && a.victim !== null)
			.map((a) => a.victim as number);
	}

	// ---- words -------------------------------------------------------------------------------

	get prompt(): string | null {
		const t = this.target;
		if (!t) return null;
		if (t.kind === 'ship') return 'Tap where the ship goes';
		if (t.kind === 'raid') return 'Tap a keep to raid';
		return t.from === null ? 'Tap a ship to move' : 'Tap where it sails';
	}
	get hexLabel(): string {
		return this.target?.kind === 'raid' ? 'Raid the keep on' : 'Move the corsair to';
	}
	get sideLabel(): string {
		return this.target?.kind === 'move' && this.target.from === null
			? 'Move the ship on'
			: 'Ship on';
	}
}
