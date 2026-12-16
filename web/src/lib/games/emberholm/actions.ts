/**
 * What you can do on your turn in Emberholm, every action with why it's off: the build buttons
 * (road, settlement, city, development card), Ashfleet's guards, Tidewild's ship, sail, stage and
 * raid, and trade. Pure: the table hands in what they read and what a tap does.
 */
import type { ActionItem } from '#lib/design/ActionBar.svelte';
import { COSTS, affords, countsText, total, type Counts } from '#lib/engine/emberholm.js';
import { RAID_COST, SHIP_COST, STAGE_COST } from '#lib/engine/tidewild.js';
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
	wide: boolean;
	mode: Mode | null;
	targets: (m: Mode) => number[];
	startMode: (m: Mode) => void;
	buy: () => void;
	/** Ashfleet's guards: whether one can act, whether you're raising one, and where they are. */
	guards: { ready: boolean; raising: boolean; show: () => void };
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
	trade: {
		why: string | null;
		open: boolean;
		offerTo: number | null;
		name: (s: number) => string;
		toggle: () => void;
	};
}

const BUILDS: { m: Mode | 'card'; label: string }[] = [
	{ m: 'road', label: 'Road' },
	{ m: 'settlement', label: 'Settlement' },
	{ m: 'city', label: 'City' },
	{ m: 'card', label: 'Card' }
];
/** What doesn't fit goes behind "More" from the end: the rarest moves last. */
const ORDER = ['road', 'settlement', 'city', 'ship', 'sail', 'trade', 'guard', 'card'];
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
		if (c.phase === 'opening') return 'Once everyone has settled';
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
	// wide screens have the guards on your mat's city aside
	if (c.isAsh && !c.wide)
		items.push({
			id: 'guard',
			label: 'Guards',
			icon: 'shield',
			note: c.guards.ready ? 'raise, act' : 'see yours',
			why: null,
			opens: true,
			on: c.guards.raising,
			onclick: c.guards.show
		});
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
	const to = c.trade.offerTo;
	items.push({
		id: 'trade',
		label: to !== null ? 'Offer' : 'Trade',
		icon: 'swap',
		note: to !== null ? `to ${c.trade.name(to)}` : undefined,
		why: c.trade.why,
		aside: true,
		on: c.trade.open,
		opens: !c.wide,
		onclick: c.trade.toggle
	});
	return items.sort((x, y) => rank(x.id) - rank(y.id));
}
