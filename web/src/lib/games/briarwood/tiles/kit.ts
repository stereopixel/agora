/**
 * What every faction's tiles are built from: the view and the plan in hand, why a tile is greyed,
 * and the two kinds of tile (one that starts a mode, one that proposes its move at once). Pure.
 */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import type {
	Action,
	Faction,
	PrivateView,
	PublicView,
	Stage,
	Turn
} from '#lib/engine/briarwood.js';
import type { Mode } from '../table.types.js';

export interface TileInput {
	pub: PublicView;
	me: number;
	/** Your private view: the Corvids' own plots. */
	priv?: PrivateView | null;
	legal: Action[];
	mode: Mode | null;
	draft: Action | null;
	busy: boolean;
	/** Start (or stop) a mode. */
	pick: (m: Mode) => void;
	/** Propose a move that needs no tap on the woods. */
	choose: (a: Action) => void;
}

type Icon = ActionItem['icon'];
type Phase = 'day' | 'any';

export interface Kit extends TileInput {
	faction: Faction;
	turn: Turn | null;
	/** Your turn's step; null on another's turn. */
	stage: Stage | null;
	why: (ok: boolean, need: string, phase?: Phase) => string | null;
	/** A tile that starts mode `id`. */
	mode_: (
		id: Mode,
		label: string,
		cost: string,
		ok: boolean,
		need: string,
		icon?: Icon,
		phase?: Phase
	) => ActionItem;
	/** A tile that proposes `a` at once. */
	direct: (
		id: string,
		label: string,
		cost: string,
		a: Action | undefined,
		need: string,
		icon?: Icon,
		phase?: Phase
	) => ActionItem;
}

export function kitFor(i: TileInput, faction: Faction): Kit {
	const turn = i.pub.turn ?? null;
	const stage = turn?.seat === i.me ? turn.stage : null;
	const why: Kit['why'] = (ok, need, phase = 'day') => {
		if (i.busy) return 'Wait for the table';
		if (i.pub.phase.type !== 'playing') return 'Not yet';
		if (!i.legal.length || turn?.seat !== i.me) return 'Not your turn yet';
		if (i.pub.prompts[0]?.seat === i.me) return 'Answer the question first';
		if (phase === 'day' && stage?.type !== 'day') return 'In your Day';
		return ok ? null : need;
	};
	return {
		...i,
		faction,
		turn,
		stage,
		why,
		mode_: (id, label, cost, ok, need, icon = 'play', phase = 'day') => ({
			id,
			label,
			cost,
			icon,
			why: why(ok, need, phase),
			on: i.mode === id,
			onclick: () => i.pick(id)
		}),
		direct: (id, label, cost, a, need, icon = 'play', phase = 'day') => ({
			id,
			label,
			cost,
			icon,
			why: why(!!a, need, phase),
			on: i.mode === id || (!!a && i.draft?.type === a.type),
			onclick: () => {
				if (a) i.choose(a);
			}
		})
	};
}
