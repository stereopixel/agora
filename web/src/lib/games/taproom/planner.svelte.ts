/**
 * Everything a Taproom player does at the table, as taps: pick a die from the coaster, tap a
 * loose die and then a space, tap a placed die to take it back or to collect, or choose what to
 * buy with a mode (Buy, Recruit, Flip, Nobles). Moves that spend things wait for one confirm
 * (`prefs.confirmMoves`). What is allowed always comes from the engine's legal moves (`plan.ts`).
 */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { paint } from './paint.js';
import { prefs } from '#lib/prefs.svelte.js';
import {
	KIND_NAME,
	TILE_NAME,
	type Action,
	type Die,
	type Kind,
	type PublicView,
	type Space,
	type Tile
} from '#lib/engine/taproom.js';
import { RULES, guestOf, seatedOf, tileOf } from './data.js';
import { buyable, canPlace, canRemove, ofType, upgradable, upgradesFor, whyNot } from './plan.js';

export type Mode = 'buy' | 'recruit' | 'upgrade' | 'nobles';

export interface Draft {
	text: string;
	action: Action;
}

interface Inputs {
	pub: () => PublicView | null;
	legal: () => Action[];
	me: () => number;
	busy: () => boolean;
	play: (a: Action) => Promise<unknown> | void;
}

/** Thalers to flip `tile` with `returns` Tavern cards given back (T5.3), never below 0. */
export function flipCost(tile: Tile, returns: number): number {
	const t = tileOf(tile);
	return Math.max(0, t.cost - (t.discount?.each ?? 0) * returns);
}

export class Planner {
	/** A loose die picked up, waiting for its space. */
	selected = $state<number | null>(null);
	/** The coaster die picked, waiting for the Take button. */
	pick = $state<number | null>(null);
	mode = $state<Mode | null>(null);
	/** One move waiting for its confirm. */
	draft = $state<Draft | null>(null);
	/** Several ways to do the same (flip with or without returns, how many Nobles). */
	choices = $state<Draft[] | null>(null);

	constructor(private o: Inputs) {}

	get legal(): Action[] {
		return this.o.legal();
	}
	get myMove(): boolean {
		return this.legal.length > 0 && !this.o.busy();
	}
	private get mine() {
		const pub = this.o.pub();
		return pub ? pub.players[this.o.me()] : null;
	}
	/** True during your Serve turn when no die is picked up and no confirm/mode is open. */
	get canDirectTap(): boolean {
		const pub = this.o.pub();
		const p = this.mine;
		return (
			this.myMove &&
			pub?.phase === 'serve' &&
			pub.serving === this.o.me() &&
			this.selected === null &&
			this.draft === null &&
			this.choices === null &&
			this.mode === null &&
			(p?.denied ?? 0) === 0
		);
	}
	/** Dishwasher +1 steps needed to place a die of `value` on `space` for your tavern. */
	boostNeeded(space: Space, value: number): number {
		const p = this.mine;
		if (!p) return 0;
		switch (space.type) {
			case 'table': {
				const t = p.tables[space.index];
				const s = t ? seatedOf(t.face) : null;
				return s && value < s.die ? s.die - value : 0;
			}
			case 'brewer':
				return value === 1 || value === 6 ? 0 : 6 - value;
			case 'monk':
				return value < 5 ? 5 - value : 0;
			default:
				return 0;
		}
	}
	/** Dishwasher +1 steps still unspent by your currently placed dice. */
	get remainingBoosts(): number {
		const p = this.mine;
		if (!p) return 0;
		let used = 0;
		for (const d of p.dice) {
			if (d.at) used += this.boostNeeded(d.at, d.value);
		}
		return Math.max(0, p.dishCap - used);
	}

	clear() {
		this.selected = null;
		this.pick = null;
		this.mode = null;
		this.draft = null;
		this.choices = null;
	}

	/** Sends a move now. */
	send(a: Action) {
		this.clear();
		void this.o.play(a);
	}

	/** Sends it, or holds it for the confirm button. */
	private stage(text: string, action: Action) {
		if (prefs.confirmMoves) {
			this.selected = null;
			this.choices = null;
			this.draft = { text, action };
		} else this.send(action);
	}

	confirm() {
		if (this.draft) this.send(this.draft.action);
	}
	cancel() {
		this.draft = null;
		this.choices = null;
		this.mode = null;
	}

	// ---- dice ----------------------------------------------------------------------------

	tapLoose(d: Die) {
		if (!this.myMove || this.mode) return;
		this.selected = this.selected === d.id ? null : d.id;
	}

	/** A die on a space: back to the tray while planning; collected while serving. */
	tapPlaced(d: Die) {
		if (!this.myMove) return;
		const pub = this.o.pub();
		if (pub?.phase === 'plan') this.send({ type: 'unplace', die: d.id });
		else if (canRemove(this.legal, d.id)) this.send({ type: 'remove', die: d.id });
	}

	tapSpace(space: Space) {
		if (this.selected === null || !canPlace(this.legal, this.selected, space)) return;
		const die = this.selected;
		this.selected = null;
		void this.o.play({ type: 'place', die, space });
	}

	tapCoaster(i: number) {
		if (this.myMove) this.pick = this.pick === i ? null : i;
	}
	takePick() {
		if (this.pick !== null) this.send({ type: 'pick', index: this.pick });
	}

	// ---- buying --------------------------------------------------------------------------

	toggle(mode: Mode) {
		this.selected = null;
		this.draft = null;
		this.choices = null;
		this.mode = this.mode === mode ? null : mode;
		if (this.mode === 'nobles') this.offerNobles();
	}

	private offerNobles() {
		this.choices = ofType(this.legal, 'nobles').map((a) => ({
			action: a,
			text: `${a.count} ${a.count === 1 ? 'Noble' : 'Nobles'} for ${RULES.nobleCosts[a.count - 1]} Beer`
		}));
	}

	tapKind(kind: Kind) {
		if ((this.mode !== 'buy' && !this.canDirectTap) || !buyable(this.legal).includes(kind)) return;
		const cost = RULES.tavern.find((t) => t.kind === kind)?.cost ?? 0;
		this.stage(`Buy a ${KIND_NAME[kind]} for ${cost} Thalers`, { type: 'buy', kind });
	}

	tapGuest(card: number, face: number | null) {
		if (
			(this.mode !== 'recruit' && !this.canDirectTap) ||
			!ofType(this.legal, 'recruit').some((a) => a.card === card)
		) {
			return;
		}
		const g = guestOf(face);
		this.stage(`Recruit this Guest for ${g?.cost ?? '?'} Beer`, { type: 'recruit', card });
	}

	tapTile(tile: Tile) {
		if (this.mode !== 'upgrade' && !this.canDirectTap) return;
		const ways = upgradesFor(this.legal, tile);
		const opts = ways.map((a) => ({
			action: a as Action,
			text:
				a.returns > 0
					? `Flip the ${TILE_NAME[tile]}: give back ${a.returns} drawn card${a.returns > 1 ? 's' : ''}, pay ${flipCost(tile, a.returns)}`
					: `Flip the ${TILE_NAME[tile]} for ${flipCost(tile, 0)} Thalers`
		}));
		if (opts.length === 1) this.stage(opts[0].text, opts[0].action);
		else if (opts.length) this.choices = opts;
	}

	choose(c: Draft) {
		this.stage(c.text, c.action);
	}

	useCounter() {
		this.stage('Spend a Counter Guest to move 1 space', { type: 'counter' });
	}

	// ---- the bar of what a turn offers ---------------------------------------------------

	get tiles(): ActionItem[] {
		const pub = this.o.pub();
		const p = this.mine;
		const serving = !!pub && pub.phase === 'serve' && pub.serving === this.o.me();
		const off = (why: string) => (serving && this.myMove ? null : why);
		const idle = serving ? 'Not now' : 'Only while you serve';
		if (!pub || !p) return [];
		const act = (
			id: string,
			label: string,
			why: string | null,
			extra: Omit<ActionItem, 'id' | 'label' | 'why'>
		): ActionItem => ({
			id,
			label,
			why: off(idle) ?? why,
			...extra
		});
		const legal = this.legal;
		return [
			act(
				'buy',
				'Buy a card',
				buyable(legal).length ? null : p.bought.every(Boolean) ? 'All bought' : 'Need more Thalers',
				{
					art: paint.card({ kind: 'brewer' }),
					tokens: [
						{
							id: 'thaler',
							img: paint.chip('thaler'),
							label: 'Thalers',
							need: 3,
							have: p.thalers,
							lacking: buyable(legal).length === 0 && !p.bought.every(Boolean),
							shape: 'plain'
						}
					],
					on: this.mode === 'buy',
					onclick: () => this.toggle('buy')
				}
			),
			act(
				'recruit',
				'Recruit Guest',
				p.recruited
					? 'One a turn'
					: ofType(legal, 'recruit').length
						? null
						: (whyNot(p.beer, 3, 'Beer') ?? 'Nothing you can afford'),
				{
					art: paint.card({ type: 'guest', cost: 3 }),
					tokens: [
						{
							id: 'beer',
							img: paint.chip('beer'),
							label: 'Beer',
							need: 3,
							have: p.beer,
							lacking: !p.recruited && ofType(legal, 'recruit').length === 0,
							shape: 'plain'
						}
					],
					on: this.mode === 'recruit',
					onclick: () => this.toggle('recruit')
				}
			),
			act('upgrade', 'Flip a tile', upgradable(legal).length ? null : 'Need more Thalers', {
				art: paint.tile('bartender', true) ?? undefined,
				tokens: [
					{
						id: 'thaler',
						img: paint.chip('thaler'),
						label: 'Thalers',
						need: 5,
						have: p.thalers,
						lacking: upgradable(legal).length === 0,
						shape: 'plain'
					}
				],
				on: this.mode === 'upgrade',
				onclick: () => this.toggle('upgrade')
			}),
			act(
				'nobles',
				'Recruit Noble',
				ofType(legal, 'nobles').length ? null : whyNot(p.beer, 9, 'Beer'),
				{
					art: paint.card({ type: 'noble' }),
					tokens: [
						{
							id: 'beer',
							img: paint.chip('beer'),
							label: 'Beer',
							need: 9,
							have: p.beer,
							shape: 'plain'
						}
					],
					on: this.mode === 'nobles',
					onclick: () => this.toggle('nobles')
				}
			),
			act('counter', 'Counter Guest', p.counterGuests > 0 ? null : 'None left', {
				art: paint.counterGuest(),
				note: `${p.counterGuests} left`,
				onclick: () => this.useCounter()
			})
		];
	}
}
