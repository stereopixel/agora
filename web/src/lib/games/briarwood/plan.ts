/**
 * Planning a move from the engine's legal actions: which glades a tap can use, and the action a
 * tap makes. Pure, so it is tested on the design views. The engine checks whatever is sent; the
 * legal list it gives is a sample for the bigger choices (a march's counts and second moves), so
 * a planned march is built here and only its shape is taken from the list.
 */
import type {
	Action,
	ActionOf,
	Building,
	Column,
	EdictSlot,
	Faction,
	Move,
	Played,
	PublicView,
	Stage
} from '#lib/engine/briarwood.js';
import { BOARDS, WARRIOR_IDX, type Cost } from './data.js';
import { afterMoves, movesFrom, ruledRegion } from './model.js';

export function ofType<T extends Action['type']>(legal: Action[], t: T): ActionOf<T>[] {
	return legal.filter((a): a is ActionOf<T> => a.type === t);
}

/** Single moves the legal list offers (march singles, Edict moves, Bootmaker), as moves. */
export function legalMoves(legal: Action[]): Move[] {
	const out: Move[] = [];
	for (const a of legal) {
		if (a.type === 'march' && a.moves.length === 1) out.push(a.moves[0]);
		else if (a.type === 'edictMove' || a.type === 'bootmaker' || a.type === 'raidMove')
			out.push(a.step);
	}
	return out;
}

/** Where a move can start, and, once one is picked, where it can go. */
export function moveTargets(moves: Move[], from: number | null): Set<number> {
	return new Set(
		from === null ? moves.map((m) => m.from) : moves.filter((m) => m.from === from).map((m) => m.to)
	);
}

/**
 * A march's next move (R6.5.2: up to two): after `done`, moves the board then allows, from the
 * rule the planned moves leave behind (RULES.md R4.2.1).
 */
export function marchNext(pub: PublicView, f: Faction, done: Move[]): Move[] {
	return movesFrom(BOARDS[pub.board], afterMoves(pub.glades, f, done), f);
}

/** Warriors that may move from `from` after the planned moves. */
export function movable(pub: PublicView, f: Faction, done: Move[], from: number): number {
	const after = afterMoves(pub.glades, f, done);
	const i = WARRIOR_IDX[f];
	return i === undefined ? 0 : after[from].warriors[i];
}

/** Moves in one March: the Marquise takes up to two (R6.5.2), the Duchy and the Corvids one each. */
export const marchLimit = (f: Faction | null): number => (f === 'duchy' || f === 'corvid' ? 1 : 2);

export function sameSlot(a: EdictSlot, b: EdictSlot): boolean {
	return a.column === b.column && a.card === b.card;
}

/** Edict actions for a column's cards (R7.5.2), whichever card. */
export function edictActions(legal: Action[], column: Column): Action[] {
	return legal.filter(
		(a) =>
			(a.type === 'edictRecruit' ||
				a.type === 'edictMove' ||
				a.type === 'edictBattle' ||
				a.type === 'edictBuild' ||
				a.type === 'disgrace') &&
			a.slot.column === column
	);
}

/** The glade an Edict action acts on (a move's origin). */
export function edictGlade(a: Action): number | null {
	switch (a.type) {
		case 'edictRecruit':
		case 'edictBattle':
		case 'edictBuild':
			return a.glade;
		case 'edictMove':
			return a.step.from;
		default:
			return null;
	}
}

/**
 * For a tapped glade, the Edict action to take: the one whose card is a glade suit before a
 * Bird card's (the Bird card can still go anywhere later), Stewards last.
 */
export function pickEdict(
	options: Action[],
	glade: number,
	birdCards: Set<number>,
	to: number | null = null
): Action | null {
	const fits = options.filter(
		(a) => edictGlade(a) === glade && (to === null || (a.type === 'edictMove' && a.step.to === to))
	);
	const rank = (a: Action) => {
		if (!('slot' in a)) return 9;
		if (a.slot.card === null) return 2;
		return birdCards.has(a.slot.card) ? 1 : 0;
	};
	return fits.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/**
 * An uprising or stirring being planned, with a supporter tapped: a picked one goes back; another
 * joins, the oldest pick making room once the cost is met (R8.4).
 */
export function toggleSupporter(picked: Played[], p: Played, cost: number): Played[] {
	if (picked.some((x) => x.card === p.card)) return picked.filter((x) => x.card !== p.card);
	return [...picked, p].slice(-cost);
}

/** A turn's steps for the prompt (RULES.md R1.4). */
export function turnSteps(
	stage: Stage | undefined
): { label: string; now?: boolean; done?: boolean }[] {
	const at = !stage ? -1 : stage.type.startsWith('dawn') ? 0 : stage.type.startsWith('day') ? 1 : 2;
	return ['Dawn', 'Day', 'Dusk'].map((label, i) => ({
		label,
		now: i === at,
		done: i < at
	}));
}

/** The seat a move is aimed at, for moves that name one. */
export function targetOf(a: Action): number | null {
	switch (a.type) {
		case 'battle':
		case 'warBurrow':
		case 'edictBattle':
			return a.defender;
		case 'exchange':
		case 'rob':
		case 'eavesdrop':
		case 'lift':
			return a.target;
		case 'coalition':
			return a.partner;
		case 'crusade':
			return a.defender;
		case 'convert':
			return a.victim;
		default:
			return null;
	}
}

/**
 * The same move aimed at each seat the engine offers it against (a glade may hold several
 * defenders; a card may name any player): empty unless there is a choice.
 */
export function otherTargets(legal: Action[], a: Action): { seat: number; action: Action }[] {
	if (targetOf(a) === null) return [];
	const same = (b: Action): boolean => {
		if (b.type !== a.type) return false;
		if (a.type === 'edictBattle' && b.type === 'edictBattle')
			return a.glade === b.glade && sameSlot(a.slot, b.slot);
		if ('glade' in a && 'glade' in b) return a.glade === b.glade;
		if ('card' in a && 'card' in b) return a.card === b.card;
		return true;
	};
	const out: { seat: number; action: Action }[] = [];
	for (const b of legal) {
		const seat = targetOf(b);
		if (seat !== null && same(b) && !out.some((o) => o.seat === seat))
			out.push({ seat, action: b });
	}
	return out.length > 1 ? out : [];
}

/** One part of an aid being planned: who it helps, the item exhausted, the item taken. */
export type AidPart = 'target' | 'item' | 'take';

/** The aid with the same card and one part changed, keeping the other parts where they can be. */
export function changeAid(
	legal: Action[],
	a: ActionOf<'aid'>,
	part: AidPart,
	value: number | string | null
): ActionOf<'aid'> {
	const fits = ofType(legal, 'aid').filter((b) => b.card === a.card && b[part] === value);
	const score = (b: ActionOf<'aid'>) =>
		(b.target === a.target ? 4 : 0) + (b.item === a.item ? 2 : 0) + (b.take === a.take ? 1 : 0);
	return fits.sort((x, y) => score(y) - score(x))[0] ?? a;
}

/** The values one part of an aid can take, the others held. */
export function aidChoices<K extends AidPart>(
	legal: Action[],
	a: ActionOf<'aid'>,
	part: K
): ActionOf<'aid'>[K][] {
	const fits = ofType(legal, 'aid').filter(
		(b) =>
			b.card === a.card &&
			(part === 'target' || b.target === a.target) &&
			(part === 'item' || part === 'target' || b.item === a.item)
	);
	return [...new Set(fits.map((b) => b[part]))];
}

// ---- choosing which glades pay or receive (R4.1.1, R6.4, R6.5.3, R6.5.4.II) ------------------

/** A glade that can give or take up to `cap` of what is being shared out. */
export interface Slot {
	glade: number;
	cap: number;
}

const slotsOf = (pub: PublicView, count: (glade: number) => number): Slot[] =>
	pub.glades.map((_, glade) => ({ glade, cap: count(glade) })).filter((s) => s.cap > 0);

/** Mills (for Dawn's timber) or lodges (for a recruit). */
export function buildingSlots(pub: PublicView, b: Building): Slot[] {
	return slotsOf(pub, (g) => pub.glades[g].buildings.filter((x) => x === b).length);
}

/** Timber that can pay for a building in `glade`. */
export function timberSlots(pub: PublicView, glade: number): Slot[] {
	const region = new Set(ruledRegion(BOARDS[pub.board], pub.glades, 'marquise', glade));
	return slotsOf(pub, (g) =>
		region.has(g) ? pub.glades[g].tokens.filter((t) => t === 'timber').length : 0
	);
}

/** Crafting pieces not yet used this turn. The Vagabond crafts with hammers instead. */
export function craftSlots(pub: PublicView, f: Faction): Slot[] {
	return slotsOf(pub, (g) => {
		const x = pub.glades[g];
		const pieces =
			f === 'marquise'
				? x.buildings.filter((b) => b === 'workshop').length
				: f === 'eyrie'
					? x.buildings.filter((b) => b === 'eyrie').length
					: f === 'alliance'
						? x.tokens.filter((t) => t === 'unrest').length
						: 0;
		return pieces - (pub.turn?.activated[g] ?? 0);
	});
}

export function withinSlots(slots: Slot[], picks: number[]): boolean {
	return picks.every(
		(g) => picks.filter((x) => x === g).length <= (slots.find((s) => s.glade === g)?.cap ?? 0)
	);
}

/**
 * The picked glades put in the order of a card's cost icons, each matching its icon (the order
 * kept where it already does); null if they can't pay it.
 */
export function arrangeCraft(pub: PublicView, cost: Cost[], picks: number[]): number[] | null {
	if (picks.length !== cost.length) return null;
	const fits = (i: number, g: number) => {
		const c = cost[i];
		return c === 'any' || pub.glades[g].suit === c.suit;
	};
	const place = (i: number, left: number[]): number[] | null => {
		if (i === cost.length) return [];
		for (const [k, g] of left.entries()) {
			if (!fits(i, g)) continue;
			const rest = place(
				i + 1,
				left.filter((_, j) => j !== k)
			);
			if (rest) return [g, ...rest];
		}
		return null;
	};
	return place(0, picks);
}

/**
 * The picks with one more at `glade`, the earliest pick elsewhere that can make room doing so;
 * null if nothing can.
 */
export function swapIn(
	picks: number[],
	glade: number,
	fits: (picks: number[]) => boolean
): number[] | null {
	for (const [i, g] of picks.entries()) {
		if (g === glade) continue;
		const next = [...picks.filter((_, j) => j !== i), glade];
		if (fits(next)) return next;
	}
	return null;
}

/**
 * A tap on a glade of a share: one more there while another pick can make room, else one fewer,
 * going to the first other glade that can take it. Null if the share can't change there.
 */
export function tapShare(
	picks: number[],
	glade: number,
	slots: Slot[],
	fits: (picks: number[]) => boolean
): number[] | null {
	const more = swapIn(picks, glade, fits);
	if (more) return more;
	const i = picks.indexOf(glade);
	if (i < 0) return null;
	for (const s of slots) {
		if (s.glade === glade) continue;
		const next = [...picks.filter((_, j) => j !== i), s.glade];
		if (fits(next)) return next;
	}
	return null;
}
