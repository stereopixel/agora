/**
 * The Underworld Expansion's moves on the board: which glades a tap can use for the Duchy's
 * assembly and ministers and the Corvids' plots, what a tap sends, and how a card swaps into a
 * planned move. Pure; the engine checks whatever is sent (UNDERWORLD.md UW10, UW11, UW12).
 */
import type {
	Action,
	ActionOf,
	Building,
	Faction,
	Minister,
	Move,
	Played,
	Plot,
	PlotView,
	PublicView
} from '#lib/engine/briarwood.js';
import { power } from './model.js';
import { ofType } from './plan.js';
import type { Mode } from './table.types.js';

export const MINISTER_NAME: Record<Minister, string> = {
	foremole: 'Foremole',
	captain: 'Captain',
	marshal: 'Marshal',
	brigadier: 'Brigadier',
	banker: 'Banker',
	mayor: 'Mayor',
	duchessOfMud: 'Duchess of Mud',
	baronOfDirt: 'Baron of Dirt',
	earlOfStone: 'Earl of Stone'
};
export const MINISTER_RANK: Record<Minister, 'squire' | 'noble' | 'lord'> = {
	foremole: 'squire',
	captain: 'squire',
	marshal: 'squire',
	brigadier: 'noble',
	banker: 'noble',
	mayor: 'noble',
	duchessOfMud: 'lord',
	baronOfDirt: 'lord',
	earlOfStone: 'lord'
};
export const MINISTER_TEXT: Record<Minister, string> = {
	foremole: 'Reveal any card: a citadel or market in any glade you rule.',
	captain: 'Start a battle.',
	marshal: 'Take a move.',
	brigadier: 'Up to two moves, or up to two battles.',
	banker: 'Spend cards of one suit: a point each.',
	mayor: 'Take the action of a swayed noble or squire.',
	duchessOfMud: '2 points if all three tunnels are on the map.',
	baronOfDirt: 'A point per market on the map.',
	earlOfStone: 'A point per citadel on the map.'
};
/** Cards revealed to sway a minister of each rank (UW10.5.3). */
export const SWAY_CARDS = { squire: 2, noble: 3, lord: 4 } as const;
export const SWAY_POINTS = { squire: 1, noble: 2, lord: 3 } as const;

/** What a minister's tile does: the kind of move it takes. */
export type MinisterKind = 'raise-citadel' | 'raise-market' | 'battle' | 'move' | 'bank' | 'plain';

export interface MinisterMode {
	minister: Minister;
	/** Whose action the Mayor copies. */
	copy: Minister | null;
	kind: MinisterKind;
}

export const ministerMode = (m: Minister, copy: Minister | null, kind: MinisterKind): Mode =>
	`min~${m}~${copy ?? '-'}~${kind}`;

export function parseMinister(mode: Mode | null): MinisterMode | null {
	if (!mode?.startsWith('min~')) return null;
	const [, minister, copy, kind] = mode.split('~');
	return {
		minister: minister as Minister,
		copy: copy === '-' ? null : (copy as Minister),
		kind: kind as MinisterKind
	};
}

/** The action a minister acts with (the Mayor's copy, or its own). */
export const acting = (m: Minister, copy: Minister | null): Minister => copy ?? m;

type Minist = ActionOf<'minister'>;
const ministers = (legal: Action[], mm: MinisterMode) =>
	ofType(legal, 'minister').filter((a) => a.minister === mm.minister && a.copy === mm.copy);

/** Single moves a minister's move offers, with the action that makes each. */
export function ministerSteps(legal: Action[], mm: MinisterMode): { step: Move; action: Action }[] {
	return ministers(legal, mm).flatMap((a) =>
		a.act?.type === 'march' && a.act.moves.length === 1
			? [{ step: a.act.moves[0], action: a as Action }]
			: []
	);
}

const isRaise = (kind: MinisterKind): kind is 'raise-citadel' | 'raise-market' =>
	kind === 'raise-citadel' || kind === 'raise-market';
const buildingOf = (kind: 'raise-citadel' | 'raise-market'): Building =>
	kind === 'raise-citadel' ? 'citadel' : 'market';

export interface UwContext {
	pub: PublicView;
	legal: Action[];
	faction: Faction | null;
	/** The Corvids' own plots. */
	plots: PlotView[];
}

/** Plots of a kind in the Corvids' supply, for a Scheme. */
export const supplyOf = (plots: PlotView[], kind: Plot) =>
	plots.filter((p) => p.glade === null && p.plot === kind);

/** Glades where an Exposure can be tried: a face-down plot with a piece of yours beside it. */
export function exposable(pub: PublicView, me: number): number[] {
	const f = pub.players[me]?.faction;
	if (!f || f === 'corvid' || !pub.corvid) return [];
	return pub.glades.flatMap((g, i) =>
		g.tokens.includes('plot') && g.plot === null && hasPiece(pub, i, f) ? [i] : []
	);
}

/** Whether `f` has a warrior, building or token in a glade (what Exposure needs). */
function hasPiece(pub: PublicView, glade: number, f: Faction): boolean {
	const g = pub.glades[glade];
	if (power(g, f) > 0) return true;
	return g.tokens.some(
		(t) =>
			(f === 'marquise' && (t === 'timber' || t === 'dam')) ||
			(f === 'alliance' && t === 'unrest') ||
			(f === 'duchy' && t === 'tunnel') ||
			(f === 'company' && typeof t === 'object' && 'trade' in t)
	);
}

/** The actions a one-tap mode offers, each with the glade it acts on. */
export function gladeActions(c: UwContext, mode: Mode | null): { glade: number; action: Action }[] {
	const { legal } = c;
	const mm = parseMinister(mode);
	if (mm) {
		return ministers(legal, mm).flatMap((a) => {
			const inner = a.act;
			if (!inner) return [];
			if (isRaise(mm.kind) && inner.type === 'raise' && inner.building === buildingOf(mm.kind))
				return [{ glade: inner.glade, action: a as Action }];
			if (mm.kind === 'battle' && inner.type === 'battle')
				return [{ glade: inner.glade, action: a as Action }];
			return [];
		});
	}
	switch (mode) {
		case 'placeDuchy':
			return ofType(legal, 'placeDuchy').map((a) => ({ glade: a.glade, action: a }));
		case 'raise-citadel':
		case 'raise-market': {
			const b = mode === 'raise-citadel' ? 'citadel' : 'market';
			return ofType(legal, 'raise')
				.filter((a) => a.building === b)
				.map((a) => ({ glade: a.glade, action: a }));
		}
		case 'dig':
			return ofType(legal, 'dig').map((a) => ({ glade: a.glade, action: a }));
		case 'flip':
			return ofType(legal, 'flip').map((a) => ({ glade: a.glade, action: a }));
		case 'clear':
			return ofType(legal, 'clear').flatMap((a) =>
				a.path.map((glade) => ({ glade, action: a as Action }))
			);
		default:
			break;
	}
	if (mode?.startsWith('scheme-')) {
		const kind = mode.slice(7) as Plot;
		const slots = new Set(supplyOf(c.plots, kind).map((p) => p.card));
		return ofType(legal, 'scheme')
			.filter((a) => slots.has(a.plot))
			.map((a) => ({ glade: a.glade, action: a }));
	}
	return [];
}

/** The pairs of plots a Trick may swap. */
export function trickPairs(legal: Action[]): [number, number][] {
	return ofType(legal, 'trick').map((a) => [a.a, a.b]);
}

/** The card a planned move spends, if it spends one. */
export function cardOfDraft(a: Action | null): Played | null {
	if (!a) return null;
	switch (a.type) {
		case 'raise':
		case 'dig':
		case 'clear':
			return a.card;
		case 'minister':
			return a.act?.type === 'raise' ? a.act.card : null;
		default:
			return null;
	}
}

/** The planned move with `card` in place of its own, if the engine offers that. */
export function withCard(legal: Action[], draft: Action, card: number): Action | null {
	const key = (a: Action): string => {
		if (a.type === 'raise') return `raise${a.glade}${a.building}`;
		if (a.type === 'dig') return `dig${a.glade}`;
		if (a.type === 'clear') return `clear${a.path.join('-')}`;
		if (a.type === 'minister' && a.act?.type === 'raise')
			return `min${a.minister}${a.copy}${a.act.glade}${a.act.building}`;
		return '';
	};
	const want = key(draft);
	if (!want) return null;
	return (
		legal.find((a) => key(a) === want && cardOfDraft(a)?.card === card && a.type === draft.type) ??
		null
	);
}
