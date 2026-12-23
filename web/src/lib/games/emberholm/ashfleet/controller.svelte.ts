/**
 * Ashfleet's part of the Emberholm table: which corners, sides and hexes are live for its moves
 * (raising and using guards, palisades, metropolises, progress cards that point at the board, and
 * the answers the fleet and the cards ask for), what a tap there sends, and the small choices
 * that aren't on the board (a seat, a good, the dice). The table reads `corners`/`sides`/
 * `hexes`, forwards taps, and renders `choice` with `AshChoice.svelte`.
 *
 * It only ever sends moves the engine listed as legal (or builds them from the same parts), so
 * a stale tap is refused by the engine, never half-applied.
 */
import type { Action, PrivateView, PublicView } from '#lib/engine/emberholm.js';
import { MAPS, mapOf, pickCards, routeOf } from '#lib/engine/emberholm.js';
import type { TableUi } from '../table-ui.js';
import {
	ASH_COSTS,
	PROGRESS_NAMES,
	TRACK_NAMES,
	type Ask,
	type AshAction,
	type Progress,
	type Track
} from '#lib/engine/ashfleet.js';

/** A board pick in progress. */
export type Target =
	| { kind: 'raise' }
	| { kind: 'move'; from: number }
	| { kind: 'chase'; from: number }
	| { kind: 'palisade' }
	| { kind: 'metropolis'; track: Track; pay: number[] }
	| {
			kind: 'card';
			card: number;
			use: Progress;
			need: 'hex' | 'hex2' | 'corner' | 'side' | 'guards';
			picks: number[];
	  };

/** A choice off the board, shown as a small chooser over the hand. */
export type Choice =
	| { kind: 'victim'; corner: number; hex: number; victims: number[] }
	| { kind: 'seat'; card: number; use: Progress; seats: number[] }
	| { kind: 'good'; card: number; use: Progress; goods: number[] }
	| { kind: 'dice'; card: number; picks: number[] }
	| { kind: 'wharf'; card: number; offers: Record<number, number | null> };

type Get = {
	pub: () => PublicView | null;
	priv: () => PrivateView | null;
	legal: () => Action[];
	me: () => number;
	send: (a: Action) => void;
};

const ash = (act: AshAction): Action => ({ type: 'ash', act });

export class AshUi implements TableUi {
	target = $state<Target | null>(null);
	choice = $state<Choice | null>(null);
	/** Your guard tapped on the board: the bar offers what it can do. */
	picked = $state<number | null>(null);
	/** A guard of yours pointed out on the board (its row on your mat is hovered or focused). */
	spot = $state<number | null>(null);

	constructor(private g: Get) {}

	get view() {
		return this.g.pub()?.ashfleet ?? null;
	}
	get mine() {
		return this.g.priv()?.ashfleet ?? null;
	}
	/** Ashfleet moves the engine lists for this seat. */
	get moves(): AshAction[] {
		return this.g.legal().flatMap((a) => (a.type === 'ash' ? [a.act] : []));
	}
	private of<T extends AshAction['type']>(type: T) {
		return this.moves.filter((a): a is Extract<AshAction, { type: T }> => a.type === type);
	}
	/** What the table waits on this seat for, if anything. */
	get ask(): Ask | null {
		const v = this.view;
		const me = this.g.me();
		return v?.ask && (v.players[me]?.owed ?? 0) > 0 ? v.ask : null;
	}

	clear() {
		this.target = null;
		this.choice = null;
		this.spot = null;
		this.picked = null;
	}
	/** Picks one of your guards out on the board (again: puts it back). */
	pick(corner: number) {
		this.picked = this.picked === corner ? null : corner;
	}

	/** A held card opened to read (the table shows it, with Play). */
	viewing = $state<{ card: number; kind: Progress } | null>(null);

	// ---- what the board offers ------------------------------------------------------------

	get corners(): number[] {
		const ask = this.ask;
		if (ask?.type === 'pillage') return this.of('pillage').map((a) => a.corner);
		if (ask?.type === 'retreat') return this.of('retreat').map((a) => a.corner);
		if (ask?.type === 'surrender') return this.of('surrender').map((a) => a.corner);
		if (ask?.type === 'recruit')
			return this.of('recruit').flatMap((a) => (a.corner === null ? [] : [a.corner]));
		const t = this.target;
		if (!t) return [];
		switch (t.kind) {
			case 'raise':
				return this.of('raise').map((a) => a.corner);
			case 'move':
				return this.of('move')
					.filter((a) => a.from === t.from)
					.map((a) => a.to);
			case 'palisade':
				return this.of('palisade').map((a) => a.corner);
			case 'metropolis':
				return this.metropolisSpots();
			case 'card':
				return t.need === 'corner' || t.need === 'guards' ? this.cardCorners(t) : [];
			default:
				return [];
		}
	}

	get sides(): number[] {
		const t = this.target;
		if (t?.kind !== 'card' || t.need !== 'side') return [];
		const pub = this.g.pub();
		if (!pub) return [];
		return pub.roads.flatMap((_, s) => (routeOf(pub, s) === null ? [] : [s]));
	}

	get hexes(): number[] {
		const t = this.target;
		const pub = this.g.pub();
		if (!t || !pub) return [];
		if (t.kind === 'chase')
			return [
				...new Set(
					this.of('chase')
						.filter((a) => a.corner === t.from)
						.map((a) => a.hex)
				)
			];
		if (t.kind !== 'card') return [];
		const map = MAPS[mapOf(pub)];
		const me = this.g.me();
		switch (t.use) {
			case 'factor':
				return map.hexes
					.filter(
						(h) =>
							pub.terrain[h.index] !== 'desert' &&
							h.corners.some((c) => pub.buildings[c]?.owner === me)
					)
					.map((h) => h.index);
			case 'tithe':
				return map.hexes.map((h) => h.index).filter((h) => h !== pub.robber);
			case 'surveyor':
				return pub.tokens.flatMap((t2, h) =>
					t2 !== null && ![2, 6, 8, 12].includes(t2) && !t.picks.includes(h) ? [h] : []
				);
			default:
				return [];
		}
	}

	get sideLabel(): string {
		return 'Remove the route on';
	}

	/** What a tap on a highlighted hex or side does (screen readers). */
	get hexLabel(): string {
		const t = this.target;
		if (t?.kind === 'chase') return `Chase the ${this.chased(t.from)} to`;
		if (t?.kind === 'card') return `${PROGRESS_NAMES[t.use]}:`;
		return 'Move the robber to';
	}

	/** Which thief a guard on `corner` may chase (TA4): its targets are land, sea, or both. */
	chased(corner: number): string {
		const pub = this.g.pub();
		const hexes = this.of('chase')
			.filter((a) => a.corner === corner)
			.map((a) => pub?.terrain[a.hex]);
		const sea = hexes.some((t) => t === 'sea');
		const land = hexes.some((t) => t !== 'sea');
		return sea && land ? 'robber or corsair' : sea ? 'corsair' : 'robber';
	}

	private metropolisSpots(): number[] {
		const pub = this.g.pub();
		const me = this.g.me();
		const cit: (number | null)[] = this.view?.metropolises ?? [];
		return (pub?.buildings ?? []).flatMap((b, c) =>
			b?.owner === me && b.city && !cit.includes(c) ? [c] : []
		);
	}

	private cardCorners(t: Extract<Target, { kind: 'card' }>): number[] {
		const pub = this.g.pub();
		const priv = this.g.priv();
		if (!pub || !priv) return [];
		const me = this.g.me();
		switch (t.use) {
			case 'mason':
				return this.mine?.palisadeCorners ?? [];
			case 'kiln':
				return priv.cityCorners;
			case 'plot': {
				const map = MAPS[mapOf(pub)];
				return (this.view?.guards ?? []).flatMap((g, c) =>
					g && g.owner !== me && map.corners[c].sides.some((s) => routeOf(pub, s) === me) ? [c] : []
				);
			}
			case 'armourer':
				return this.moves
					.filter(
						(a): a is Extract<AshAction, { type: 'use' }> =>
							a.type === 'use' && a.card === t.card && a.kind === 'armourer'
					)
					.map((a) => a.at[0])
					.filter((c) => !t.picks.includes(c));
			default:
				return [];
		}
	}

	// ---- taps -----------------------------------------------------------------------------

	oncorner(c: number) {
		const ask = this.ask;
		if (ask?.type === 'pillage') return this.g.send(ash({ type: 'pillage', corner: c }));
		if (ask?.type === 'retreat') return this.g.send(ash({ type: 'retreat', corner: c }));
		if (ask?.type === 'surrender') return this.g.send(ash({ type: 'surrender', corner: c }));
		if (ask?.type === 'recruit') return this.g.send(ash({ type: 'recruit', corner: c }));
		const t = this.target;
		if (!t) return;
		if (t.kind === 'raise') {
			const raise = this.of('raise').find((a) => a.corner === c);
			this.target = null;
			if (raise) this.g.send(ash(raise));
			return;
		}
		if (t.kind === 'move') {
			this.target = null;
			return this.g.send(ash({ type: 'move', from: t.from, to: c }));
		}
		if (t.kind === 'palisade') {
			const a = this.of('palisade').find((x) => x.corner === c);
			this.target = null;
			if (a) this.g.send(ash(a));
			return;
		}
		if (t.kind === 'metropolis') {
			this.target = null;
			const pay = t.pay;
			return this.g.send(ash({ type: 'improve', track: t.track, pay, metropolis: c }));
		}
		if (t.kind === 'card') {
			if (t.use === 'armourer') {
				const picks = [...t.picks, c];
				if (picks.length >= 2 || this.cardCorners({ ...t, picks }).length === 0)
					return this.useCard(t.card, 'armourer', picks);
				this.target = { ...t, picks };
				return;
			}
			if (t.use === 'kiln') {
				const priv = this.g.priv();
				const pay = priv ? pickCards(priv.hand, ASH_COSTS.kiln) : null;
				if (!pay) return this.clear();
				return this.useCard(t.card, 'kiln', [c], null, pay);
			}
			return this.useCard(t.card, t.use, [c]);
		}
	}

	onhex(h: number) {
		const t = this.target;
		if (!t) return;
		if (t.kind === 'chase') {
			const victims = [
				...new Set(
					this.of('chase')
						.filter((a) => a.corner === t.from && a.hex === h && a.victim !== null)
						.map((a) => a.victim as number)
				)
			];
			if (victims.length <= 1) {
				this.target = null;
				return this.g.send(
					ash({ type: 'chase', corner: t.from, hex: h, victim: victims[0] ?? null })
				);
			}
			this.target = null;
			this.choice = { kind: 'victim', corner: t.from, hex: h, victims };
			return;
		}
		if (t.kind !== 'card') return;
		if (t.use === 'surveyor') {
			const picks = [...t.picks, h];
			if (picks.length < 2) {
				this.target = { ...t, picks };
				return;
			}
			return this.useCard(t.card, 'surveyor', picks);
		}
		this.useCard(t.card, t.use, [h]);
	}

	onside(s: number) {
		const t = this.target;
		if (t?.kind === 'card' && t.need === 'side') this.useCard(t.card, t.use, [s]);
	}

	// ---- actions from the City panel and the choosers ------------------------------------

	/** Starts (or stops) raising a militia: the board shows the free corners on your roads. */
	raise() {
		this.choice = null;
		this.target = this.target?.kind === 'raise' ? null : { kind: 'raise' };
	}

	palisade() {
		this.choice = null;
		this.target = { kind: 'palisade' };
	}

	improve(track: Track) {
		const a = this.of('improve').find((x) => x.track === track);
		if (!a) return;
		const spots = this.metropolisSpots();
		if (a.metropolis !== null && spots.length > 1) {
			this.choice = null;
			this.target = { kind: 'metropolis', track, pay: a.pay };
			return;
		}
		this.g.send(ash(a));
	}

	/** Guard chooser buttons. */
	guardMoves(corner: number) {
		return {
			activate: this.of('activate').find((a) => a.corner === corner) ?? null,
			promote: this.of('promote').find((a) => a.corner === corner) ?? null,
			move: this.of('move').some((a) => a.from === corner),
			chase: this.of('chase').some((a) => a.corner === corner)
		};
	}
	guardAct(corner: number, what: 'activate' | 'promote' | 'move' | 'chase') {
		const m = this.guardMoves(corner);
		this.choice = null;
		this.spot = null;
		this.picked = null;
		if (what === 'activate' && m.activate) return this.g.send(ash(m.activate));
		if (what === 'promote' && m.promote) return this.g.send(ash(m.promote));
		if (what === 'move') this.target = { kind: 'move', from: corner };
		if (what === 'chase') this.target = { kind: 'chase', from: corner };
	}

	/** Whether a held card can be played now. */
	playable(card: number): boolean {
		return this.moves.some((a) => a.type === 'use' && a.card === card);
	}

	/** Plays a held card, asking for whatever it needs first. */
	play(card: number, kind: Progress) {
		this.clear();
		const listed = this.moves.filter(
			(a): a is Extract<AshAction, { type: 'use' }> => a.type === 'use' && a.card === card
		);
		if (!listed.length) return;
		switch (kind) {
			case 'rally':
			case 'hoist':
			case 'arsonist':
			case 'alliance':
			case 'paddies':
			case 'quarry':
			case 'pathfinders':
				return this.useCard(card, kind, []);
			case 'broker':
			case 'informer':
			case 'turncoat': {
				const seats = [...new Set(listed.map((a) => a.seat as number))];
				if (seats.length === 1) return this.useCard(card, kind, [], seats[0]);
				this.choice = { kind: 'seat', card, use: kind, seats };
				return;
			}
			case 'hoard':
				this.choice = { kind: 'good', card, use: kind, goods: [0, 1, 2, 3, 4] };
				return;
			case 'levy':
				this.choice = { kind: 'good', card, use: kind, goods: [5, 6, 7] };
				return;
			case 'convoy':
				this.choice = { kind: 'good', card, use: kind, goods: [0, 1, 2, 3, 4, 5, 6, 7] };
				return;
			case 'augury':
				this.choice = { kind: 'dice', card, picks: [] };
				return;
			case 'wharf':
				this.choice = { kind: 'wharf', card, offers: {} };
				return;
			case 'factor':
			case 'tithe':
				this.target = { kind: 'card', card, use: kind, need: 'hex', picks: [] };
				return;
			case 'surveyor':
				this.target = { kind: 'card', card, use: kind, need: 'hex2', picks: [] };
				return;
			case 'mason':
			case 'kiln':
			case 'plot':
				this.target = { kind: 'card', card, use: kind, need: 'corner', picks: [] };
				return;
			case 'armourer':
				this.target = { kind: 'card', card, use: kind, need: 'guards', picks: [] };
				return;
			case 'envoy':
				this.target = { kind: 'card', card, use: kind, need: 'side', picks: [] };
				return;
			case 'charter':
			case 'press':
				return;
		}
	}

	useCard(
		card: number,
		kind: Progress,
		at: number[],
		seat: number | null = null,
		pay: number[] = []
	) {
		this.clear();
		this.g.send(ash({ type: 'use', card, kind, at, seat, pay }));
	}

	/** Wharf: send one resource card to each rival offered one. */
	sendWharf(card: number, offers: Record<number, number | null>) {
		const priv = this.g.priv();
		if (!priv) return;
		const at: number[] = [];
		const pay: number[] = [];
		const used = new Set<number>();
		for (const [seat, good] of Object.entries(offers)) {
			if (good === null) continue;
			const c = priv.hand.find((h) => h.resource === good && !used.has(h.card));
			if (!c) continue;
			used.add(c.card);
			at.push(Number(seat));
			pay.push(c.card);
		}
		if (at.length) this.useCard(card, 'wharf', at, null, pay);
	}

	/** What the prompt says while a pick is in progress (null: nothing in progress). */
	get prompt(): string | null {
		const t = this.target;
		if (!t) return null;
		switch (t.kind) {
			case 'raise':
				return 'Tap a marked corner on your roads for the militia';
			case 'move':
				return 'Tap where the guard goes';
			case 'chase':
				return `Tap the hex to chase the ${this.chased(t.from)} to`;
			case 'palisade':
				return 'Tap the city for the palisade';
			case 'metropolis':
				return `Tap the city for the ${TRACK_NAMES[t.track]} metropolis`;
			case 'card':
				switch (t.use) {
					case 'surveyor':
						return t.picks.length ? 'Now the other token' : 'Tap the first token to swap';
					case 'armourer':
						return t.picks.length ? 'Tap another guard, or Done' : 'Tap a guard to promote';
					case 'envoy':
						return 'Tap an open road or ship to remove';
					default:
						return `${PROGRESS_NAMES[t.use]}: tap where`;
				}
		}
	}
}
