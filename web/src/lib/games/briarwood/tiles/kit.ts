/**
 * What every faction's tiles are built from: the view and the plan in hand, why a tile is greyed,
 * and the two kinds of tile (one that starts a mode, one that proposes its move at once). Pure.
 */
import type { ActionItem } from '#lib/design/action.js';
import type { CostToken } from '#lib/design/cost-chips.js';
import type {
	Action,
	Faction,
	PrivateView,
	PublicView,
	Stage,
	Turn
} from '#lib/engine/briarwood.js';
import { bwPic, warriorPic, type BwSymbol } from '../symbols.js';
import type { Mode } from '../table.types.js';

/** Each action's picture: the thing it makes, moves or spends. */
const PICTURE: Record<string, BwSymbol> = {
	march: 'boots',
	move: 'boots',
	travel: 'boots',
	slink: 'boots',
	bootmaker: 'boots',
	raidMove: 'boots',
	fundMove: 'boots',
	battle: 'sword',
	crusade: 'sword',
	fundBattle: 'sword',
	warBurrow: 'sword',
	'build-mill': 'mill',
	'build-workshop': 'workshop',
	'build-lodge': 'lodge',
	overtime: 'timber',
	hawk: 'bird',
	strike: 'crossbow',
	repair: 'hammer',
	explore: 'torch',
	scorch: 'torch',
	aid: 'card',
	quest: 'item',
	uprise: 'den',
	stir: 'unrest',
	organise: 'unrest',
	rally: 'card',
	sanctify: 'garden',
	ritualBuild: 'garden',
	ritualScore: 'garden',
	reveal: 'card',
	fundPost: 'trade',
	fundDraw: 'card',
	fund: 'coin',
	setPrices: 'coin',
	buy: 'coin',
	'raise-citadel': 'citadel',
	'raise-market': 'market',
	dig: 'tunnel',
	flip: 'plot',
	trick: 'plot'
};
/** Actions that put a warrior on the map show yours. */
const WARRIORS = new Set([
	'recruit',
	'raidRecruit',
	'ritualRecruit',
	'fundRecruit',
	'convert',
	'drill',
	'ritualSacrifice',
	'burrow',
	'muster'
]);

function tileArt(id: string, faction: Faction, seat: number): string | undefined {
	if (WARRIORS.has(id)) return warriorPic(faction, seat);
	if (id.startsWith('scheme-') || id.startsWith('expose-')) return bwPic('plot', seat);
	if (id.startsWith('col-')) return COLUMN_PICTURE[id.slice(4)](faction, seat);
	const key = PICTURE[id];
	return key && bwPic(key, seat);
}
const COLUMN_PICTURE: Record<string, (f: Faction, seat: number) => string | undefined> = {
	recruit: warriorPic,
	move: () => bwPic('boots'),
	battle: () => bwPic('sword'),
	build: (_f, seat) => bwPic('eyrie', seat)
};

/** Extracts visual `CostToken[]` for costs that spend timber or a Bird card. */
function costTokensFor(cost: string): CostToken[] | undefined {
	const timber = cost.match(/^(\d+)\s+timber/);
	if (timber) {
		const need = Number(timber[1]);
		if (need > 0)
			return [{ id: 'timber', img: bwPic('timber'), label: 'timber', need, shape: 'plain' }];
	}
	if (cost === 'Bird card') {
		return [{ id: 'bird', img: bwPic('bird'), label: 'Bird card', need: 1, shape: 'plain' }];
	}
	return undefined;
}

const PRIMARY_PREFIX = /^(build-|battle|strike|revolt|craft|plot|dig|sanctify|roost)/;

/** An action, with the step of the turn it belongs to; none for what any step may allow. */
export type Tile = ActionItem & { step?: string };
/** Marks actions as belonging to one step of the turn (`steps.ts`). */
export const inStep = (step: string, tiles: ActionItem[]): Tile[] =>
	tiles.map((t) => ({ ...t, step }));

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
