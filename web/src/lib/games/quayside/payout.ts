/**
 * The year's income as it is told (docs/motion.md), one step per player: their businesses light
 * together, then pay in one quick run, biggest first. Every business pays on its own, with its own
 * plaque (`ScoreFloats.svelte`), one note higher each, while the card's tag counts up by it and,
 * on your card, your money with it. Single shops run faster, and a big town's run is squeezed to
 * fit, so a late year takes little longer than an early one. Pure.
 */
import { CLIMB, type Count } from '#lib/audio/cue.js';
import type { Part, Step } from '#lib/design/motion/story.js';
import { TRADES, marksShort, type PublicView } from '#lib/engine/quayside.js';
import { does, lotAt, plural, scoreAt, voice, type Names } from './anchors.js';

/** One business paying in a run. */
export interface Pay {
	trade: number;
	lots: number[];
	income: number;
	/** Ms from the start of the step. */
	at: number;
}

/** One player's year: what the board draws while their step plays. */
export interface PayRun {
	/** The year that paid, 0-based. */
	year: number;
	owner: number;
	/** Biggest first. */
	pays: Pay[];
	total: number;
}

/** Income counts up: a tick per 20k, the till's bell from 100k. */
export const COUNT: Count = {
	tick: 'quayside.tick',
	per: 20_000,
	till: { id: 'quayside.till', from: 100_000 }
};

/** The businesses are lit and the caption says who earns what, before anything pays. */
const LEAD = 400;
/** Ms from one business to the next, and after a single shop. */
const GAP = 300;
const SINGLE_GAP = 110;
/** The longest a run takes before its gaps are squeezed. */
const RUN_MAX = 1700;
/** The whole run stands, to be read. */
const REST = 950;
/** The longest a year's income takes, shared by the players it pays. */
export const PAYOUT_MAX = 13_000;
/** Ms between the ticks of one business. */
const TICK = 75;

type Paid = Pick<PublicView, 'history'>;
type Town = Paid & Pick<PublicView, 'businesses' | 'seats'>;

/**
 * The year's income between two views: one run per player it paid. None for the first view or
 * when the game went back.
 */
export function payRuns(was: Paid | null, now: Town): PayRun[] {
	if (!was || now.history.length <= was.history.length) return [];
	const year = now.history.length - 1;
	const runs: PayRun[] = [];
	for (let owner = 0; owner < now.seats; owner++) {
		const own = now.businesses
			.filter((b) => b.owner === owner && b.income > 0)
			.sort((a, b) => b.income - a.income || b.lots.length - a.lots.length);
		if (!own.length) continue;
		runs.push({
			year,
			owner,
			pays: own.map(({ trade, lots, income }) => ({ trade, lots, income, at: 0 })),
			total: own.reduce((sum, b) => sum + b.income, 0)
		});
	}
	const most = Math.min(RUN_MAX, PAYOUT_MAX / Math.max(1, runs.length) - LEAD - REST);
	for (const r of runs) {
		const gaps = r.pays.slice(0, -1).map((p) => (p.lots.length > 1 ? GAP : SINGLE_GAP));
		const squeeze = Math.min(
			1,
			most /
				Math.max(
					1,
					gaps.reduce((a, b) => a + b, 0)
				)
		);
		let at = LEAD;
		for (const [k, p] of r.pays.entries()) {
			p.at = Math.round(at);
			at += (gaps[k] ?? 0) * squeeze;
		}
	}
	return runs;
}

/** Your money that a run has yet to pay, held a business at a time (`heldMoney`). */
const payKey = (year: number, k: number) => `pay:${year}:${k}`;
/** Your money as the story has told it: what is still to be paid is not there yet. */
export function heldMoney(money: number, held: ReadonlyMap<string, unknown>): number {
	let left = 0;
	for (const [k, v] of held) if (k.startsWith('pay:')) left += v as number;
	return money - left;
}

/**
 * The run counted on its player's card: each tick's note, and the tag rolling with it. The caption
 * says it is what they earn, so the tag stays short enough to sit on a phone's card.
 */
function counted(run: PayRun, n: Names, seats: number): Part[] {
	const v = voice(run.owner, n, seats);
	const anchor = scoreAt(run.owner, n.me);
	const ticks = run.pays.flatMap((p, k) => {
		const many = Math.ceil(p.income / COUNT.per);
		const next = run.pays[k + 1]?.at ?? Infinity;
		const step = Math.min(TICK, (next - p.at) / many);
		const before = run.pays.slice(0, k).reduce((sum, b) => sum + b.income, 0);
		return Array.from({ length: many }, (_, i) => ({
			at: Math.round(p.at + i * step),
			sum: before + Math.round(((i + 1) / many) * p.income)
		}));
	});
	const top = CLIMB.length - 1;
	const parts = ticks.flatMap((t, i): Part[] => {
		// a long run climbs the same scale in smaller steps, so it is still rising at its end
		const note = ticks.length <= CLIMB.length ? i : Math.floor((i * top) / (ticks.length - 1));
		return [
			{
				at: t.at,
				kind: 'cue',
				cues: [{ id: COUNT.tick, ...v, rate: 2 ** (CLIMB[note] / 12), gap: 0 }]
			},
			{
				at: t.at,
				kind: 'tag',
				seat: run.owner,
				anchor,
				text: `+${marksShort(t.sum)}`
			}
		];
	});
	if (COUNT.till && run.total >= COUNT.till.from)
		parts.push({
			at: ticks.at(-1)!.at + TICK,
			kind: 'cue',
			cues: [{ id: COUNT.till.id, ...v, gap: 0 }]
		});
	return parts;
}

/** What paid, in a few words: "6 businesses, biggest first". */
function paidBy(pays: Pay[]): string {
	if (pays.every((p) => p.lots.length === 1) && pays.length > 1)
		return plural(pays.length, 'single shop');
	if (pays.length > 1) return `${pays.length} businesses, biggest first`;
	const [{ trade, lots }] = pays;
	return `${TRADES[trade].name}, ${lots.length} of ${TRADES[trade].full} shops`;
}

/** The year's income: one step per player, in `order`. */
export function payoutSteps(was: Paid, now: Town, order: number[], n: Names): Step[] {
	const runs = payRuns(was, now);
	return order.flatMap((seat): Step[] => {
		const run = runs.find((r) => r.owner === seat);
		if (!run) return [];
		const ms = run.pays.at(-1)!.at + REST;
		const parts: Part[] = [{ at: 0, kind: 'board', ms, data: run }, ...counted(run, n, now.seats)];
		// only your own money is on the table
		const mine = seat === n.me;
		if (mine)
			run.pays.forEach((p, k) =>
				parts.push({ at: p.at, kind: 'reveal', keys: [payKey(run.year, k)] })
			);
		return [
			{
				id: `pay-${run.year}-${seat}`,
				seat,
				title: `${does(n, seat, 'earn', 'earns')} ${marksShort(run.total)}`,
				sub: paidBy(run.pays),
				focus: run.pays.flatMap((p) => p.lots).map(lotAt),
				hold: mine
					? Object.fromEntries(run.pays.map((p, k) => [payKey(run.year, k), p.income]))
					: undefined,
				parts,
				ms
			}
		];
	});
}
