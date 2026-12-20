/**
 * What every faction's tiles are built from: the view and the plan in hand, why a tile is greyed,
 * and the two kinds of tile (one that starts a mode, one that proposes its move at once). Pure.
 */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import type { CostToken } from '#lib/design/cost-chips.js';
import type {
	Action,
	Faction,
	PrivateView,
	PublicView,
	Stage,
	Turn
} from '#lib/engine/briarwood.js';
import { ANIMAL, ART } from '../px.js';
import type { Mode } from '../table.types.js';

/** Maps Briarwood action tile ids to their painted `@2x` sprite art. */
function tileArt(id: string, faction: Faction, seat: number): string | undefined {
	if (id === 'march' || id === 'move' || id === 'slip') return ART.href('item-boots');
	if (id === 'battle' || id === 'strike') return ART.href('item-sword');
	if (id === 'recruit' || id === 'muster' || id === 'organise' || id === 'train')
		return ART.href(ANIMAL[faction], seat);
	if (id === 'build-mill') return ART.href('sawmill', seat);
	if (id === 'build-smithy') return ART.href('workshop', seat);
	if (id === 'build-lodge') return ART.href('lodge', seat);
	if (id === 'overtime') return ART.href('timber');
	if (id === 'hawk') return ART.href('suit-bird');
	if (id === 'craft' || id === 'repair') return ART.href('item-hammer');
	if (id === 'explore') return ART.href('item-torch');
	if (id === 'aid' || id === 'quest' || id === 'dividends' || id === 'funds')
		return ART.href('item-coins');
	if (id === 'revolt' || id === 'spread' || id === 'mobilise') return ART.href('unrest', seat);
	if (id === 'roost' || id === 'build-roost') return ART.href('roost', seat);
	if (id === 'garden' || id === 'sanctify' || id === 'convert' || id === 'crusade')
		return ART.href('garden', seat);
	if (id === 'post' || id === 'trade') return ART.href('trade', seat);
	if (id === 'citadel' || id === 'build-citadel') return ART.href('citadel', seat);
	if (id === 'market' || id === 'build-market') return ART.href('market', seat);
	if (id === 'dig' || id === 'tunnel') return ART.href('tunnel', seat);
	if (id === 'plot' || id === 'trick' || id === 'flip') return ART.href('plot', seat);
	return undefined;
}

/** Extracts visual `CostToken[]` for costs that spend timber or a Bird card. */
function costTokensFor(cost: string): CostToken[] | undefined {
	const timber = cost.match(/^(\d+)\s+timber/);
	if (timber) {
		const need = Number(timber[1]);
		if (need > 0)
			return [{ id: 'timber', img: ART.href('timber'), label: 'timber', need, shape: 'plain' }];
	}
	if (cost === 'Bird card') {
		return [{ id: 'bird', img: ART.href('suit-bird'), label: 'Bird card', need: 1, shape: 'plain' }];
	}
	return undefined;
}

const PRIMARY_PREFIX = /^(build-|battle|strike|revolt|craft|plot|dig|sanctify|roost)/;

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
	const buildItem = (
		id: string,
		label: string,
		cost: string,
		whyVal: string | null,
		on: boolean,
		icon: Icon | undefined,
		onclick: () => void
	): ActionItem => {
		const art = tileArt(id, faction, i.me);
		const tokens = costTokensFor(cost);
		return {
			id,
			label,
			art,
			icon: art ? undefined : icon,
			tokens,
			note: tokens ? undefined : cost,
			emphasis: tokens || PRIMARY_PREFIX.test(id) ? 'primary' : 'secondary',
			why: whyVal,
			on,
			onclick
		};
	};
	return {
		...i,
		faction,
		turn,
		stage,
		why,
		mode_: (id, label, cost, ok, need, icon = 'play', phase = 'day') =>
			buildItem(id, label, cost, why(ok, need, phase), i.mode === id, icon, () => i.pick(id)),
		direct: (id, label, cost, a, need, icon = 'play', phase = 'day') =>
			buildItem(
				id,
				label,
				cost,
				why(!!a, need, phase),
				i.mode === id || (!!a && i.draft?.type === a.type),
				icon,
				() => {
					if (a) i.choose(a);
				}
			)
	};
}
