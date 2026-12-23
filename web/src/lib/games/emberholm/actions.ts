/**
 * What you can do on your turn in Emberholm, every action with why it's off: the build buttons
 * (road, settlement, city, development card), Ashfleet's militia and palisade, Tidewild's ship,
 * sail, stage and raid. Pure: the table hands in what they read and what a tap does.
 */
import type { ActionItem } from '#lib/design/action.js';
import {
	COSTS,
	PIECES,
	affords,
	countsText,
	total,
	type Counts,
	type PublicView
} from '#lib/engine/emberholm.js';
import { ASH_COSTS, PALISADES } from '#lib/engine/ashfleet.js';
import { RAID_COST, SHIP_COST, STAGE_COST } from '#lib/engine/tidewild.js';
import { guardsOf, palisadesOut, type AshCtx } from './ashfleet/reasons.js';
import type { Mode } from './moves.svelte.js';
import { missingOf, shortReason } from './table.logic.js';

export interface ActionsCtx {
	phase: string;
	myTurn: boolean;
	/** Your turn's main step. */
	main: boolean;
	busy: boolean;
	have: Counts;
	canBuy: boolean;
	isAsh: boolean;
	isTide: boolean;
	mode: Mode | null;
	targets: (m: Mode) => number[];
	startMode: (m: Mode) => void;
	buy: () => void;
	/** Ashfleet's own builds: why each is off, and what a tap does. */
	ash: null | {
		raise: { why: string | null; go: () => void };
		palisade: { why: string | null; go: () => void };
		raising: boolean;
		placing: boolean;
	};
	/** Tidewild, when on. */
	tide: null | {
		canShip: boolean;
		canMove: boolean;
		canWork: boolean;
		raidable: boolean;
		goal: 'works' | 'keeps' | null;
		raided: boolean;
		target: string | null;
		ship: () => void;
		move: () => void;
		work: () => void;
		raid: () => void;
	};
}

const BUILDS: { m: Mode | 'card'; label: string }[] = [
	{ m: 'road', label: 'Road' },
	{ m: 'settlement', label: 'Settlement' },
	{ m: 'city', label: 'City' },
	{ m: 'card', label: 'Card' }
];
/** The order the Build list keeps all game. */
const ORDER = ['road', 'settlement', 'city', 'guard', 'palisade', 'ship', 'sail', 'card'];
const rank = (id: string) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);

export function actionItems(c: ActionsCtx): ActionItem[] {
	const buildable = (m: Mode | 'card') => {
		if (!c.main || c.busy) return false;
		if (m === 'card') return c.canBuy;
		return affords(c.have, COSTS[m]) && c.targets(m).length > 0;
	};
	/** Why a build button is off: it stays on the table all game, so it says. */
	const whyNot = (m: Mode | 'card'): string => {
		if (!c.myTurn) return 'Not your turn';
		if (c.phase === 'opening') return 'After the opening';
		if (c.phase === 'roll') return 'Roll first';
		if (c.phase !== 'main') return 'Finish this step first';
		if (c.busy) return 'Sending';
		const missing = missingOf(COSTS[m], c.have);
		if (total(missing)) return `Need ${countsText(missing)}`;
		return m === 'card' ? 'No cards left' : 'Nowhere to build one';
	};
	/**
	 * The few words a blocked tile shows under its cost: what's missing, or that there's no spot.
	 * Nothing for "not now" reasons (the prompt says whose turn and what step it is).
	 */
	const shortWhy = (cost: Counts, why: string) =>
		!c.main || c.busy ? undefined : shortReason(cost, why, c.have);
	/** Why a goal's paid move is off: the cost first, else where to stand. */
	const whyNotGoal = (cost: Counts, where: string) => {
		if (!c.main) return 'Not your turn';
		const missing = missingOf(cost, c.have);
		return total(missing) ? `Need ${countsText(missing)}` : where;
	};

	const items: ActionItem[] = BUILDS.filter((b) => !c.isAsh || b.m !== 'card').map((b) => {
		const ok = buildable(b.m);
		const why = whyNot(b.m);
		return {
			id: b.m,
			label: b.m === 'card' ? 'Dev card' : b.label,
			cost: COSTS[b.m],
			why: ok ? null : why,
			short: ok ? undefined : shortWhy(COSTS[b.m], why),
			on: b.m === 'card' ? undefined : c.mode === b.m,
			onclick: () => (b.m === 'card' ? c.buy() : c.startMode(b.m as Mode))
		};
	});
	if (c.ash) {
		const { raise, palisade, raising, placing } = c.ash;
		items.push({
			id: 'guard',
			label: 'Militia',
			cost: ASH_COSTS.guard,
			why: raise.why,
			on: raising,
			onclick: raise.go
		});
		items.push({
			id: 'palisade',
			label: 'Palisade',
			cost: ASH_COSTS.palisade,
			why: palisade.why,
			on: placing,
			onclick: palisade.go
		});
	}
	const t = c.tide;
	if (t) {
		const shipWhy = (): string => {
			if (c.busy) return 'Sending';
			const missing = missingOf(SHIP_COST, c.have);
			return total(missing) ? `Need ${countsText(missing)}` : 'Nowhere to sail one';
		};
		items.push({
			id: 'ship',
			label: 'Ship',
			cost: SHIP_COST,
			why: t.canShip && !c.busy ? null : c.main ? shipWhy() : 'Not your turn',
			short: c.main && !c.busy ? shortWhy(SHIP_COST, shipWhy()) : undefined,
			on: t.target === 'ship',
			onclick: t.ship
		});
		items.push({
			id: 'sail',
			label: 'Sail',
			note: '1 a turn',
			why:
				c.main && !c.busy && t.canMove ? null : c.main ? 'No ship can move now' : 'Not your turn',
			on: t.target === 'move',
			onclick: t.move
		});
		if (t.goal === 'works')
			items.push({
				id: 'stage',
				label: 'Stage',
				cost: STAGE_COST,
				why:
					c.main && !c.busy && t.canWork ? null : whyNotGoal(STAGE_COST, 'Build beside the works'),
				onclick: t.work
			});
		else if (t.goal === 'keeps')
			items.push({
				id: 'raid',
				label: 'Raid',
				cost: RAID_COST,
				why:
					c.main && !c.busy && t.raidable
						? null
						: whyNotGoal(RAID_COST, t.raided ? 'One raid a turn' : 'Sail beside a keep'),
				on: t.target === 'raid',
				onclick: t.raid
			});
	}
	return items.sort((x, y) => rank(x.id) - rank(y.id));
}

/** How many of each piece `me` has left to build. */
export function leftOf(
	pub: PublicView,
	me: number,
	ash: AshCtx | null
): Partial<Record<string, number>> {
	const p = pub.players[me];
	if (!p) return {};
	return {
		road: PIECES.road - p.roads,
		settlement: PIECES.settlement - p.settlements,
		city: PIECES.city - p.cities,
		card: pub.devDeck,
		...(ash && {
			guard: 2 - guardsOf(ash).filter((x) => x.g.rank === 1).length,
			palisade: PALISADES - palisadesOut(ash)
		}),
		...(pub.tidewild && { ship: pub.tidewild.shipsLeft[me] })
	};
}
