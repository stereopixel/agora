/**
 * Which pixel effects play at a Quayside table (docs/fx.md). Pure: a scoring beat gives its
 * map-anchored effects (`fxForBeat`), and a board change between two views gives its effects
 * (`fxForDiff`). Every anchor is map- or seat-referenced (`[data-fx-lot]`, `[data-mat-seat]`),
 * so effects follow pan and zoom.
 */
import { TRADES, type PublicView } from '#lib/engine/quayside.js';
import type { FxCall } from '#lib/fx/fx.js';
import type { Beat } from './beats.svelte.js';

export const lotAt = (lot: number) => `[data-fx-lot="${lot}"]`;
export const seatAt = (seat: number) => `[data-mat-seat="${seat}"]`;

/** Effects on a seat's panel draw at 1 CSS px per art px so they stay neatly inside the panel. */
const PANEL_PX = 1;
/** Cap simultaneous per-lot effects on big simultaneous reveals so the board stays readable. */
const MAX_LOT_FX = 8;
const LOT_STAGGER = 70;

export type FxView = Pick<PublicView, 'year' | 'lots' | 'businesses' | 'deals'>;

/** Effects for a year-end scoring beat: map-anchored burst/spark on the paying business(es)
 * plus a celebratory beam on the owner's seat panel. */
export function fxForBeat(beat: Beat): FxCall[] {
	if (beat.kind === 'business') {
		const complete = beat.lots.length >= beat.full;
		return [
			{ id: complete ? 'burst' : 'spark', at: lotAt(beat.lots[0]), seat: beat.owner, delay: 0 },
			{ id: 'beam', at: seatAt(beat.owner), seat: beat.owner, px: PANEL_PX, delay: 220 }
		];
	}
	const out: FxCall[] = beat.items.slice(0, 4).map((item, k) => ({
		id: 'spark',
		at: lotAt(item.lot),
		seat: beat.owner,
		delay: k * 70
	}));
	out.push({ id: 'beam', at: seatAt(beat.owner), seat: beat.owner, px: PANEL_PX, delay: 220 });
	return out;
}

/** Effects for what changed between two views: new shops settling, completed businesses bursting,
 * new deeds landing, and struck deals sparking on the two traders' panels. */
export function fxForDiff(was: FxView | null, now: FxView): FxCall[] {
	if (!was || now.year < was.year) return [];
	const out: FxCall[] = [];

	// 1. Newly built shops settle on their lots in staggered order
	const builtLots: number[] = [];
	const claimedLots: number[] = [];
	for (let i = 0; i < now.lots.length; i++) {
		const prev = was.lots[i];
		const cur = now.lots[i];
		if (!prev) continue;
		if (prev.shop === null && cur.shop !== null) {
			builtLots.push(i);
		} else if (prev.owner === null && cur.owner !== null && cur.shop === null) {
			claimedLots.push(i);
		}
	}

	builtLots.slice(0, MAX_LOT_FX).forEach((lot, k) => {
		const owner = now.lots[lot]?.owner;
		out.push({
			id: 'settle',
			at: lotAt(lot),
			seat: owner ?? undefined,
			delay: k * LOT_STAGGER
		});
	});

	// 2. Newly completed businesses burst on their first lot
	const wasComplete = new Set(
		was.businesses
			.filter((b) => b.lots.length >= TRADES[b.trade].full)
			.map((b) => `${b.owner}:${b.trade}:${b.lots[0]}`)
	);
	for (const b of now.businesses) {
		if (b.lots.length < TRADES[b.trade].full) continue;
		const key = `${b.owner}:${b.trade}:${b.lots[0]}`;
		if (!wasComplete.has(key)) {
			out.push({
				id: 'burst',
				at: lotAt(b.lots[0]),
				seat: b.owner,
				delay: Math.min(builtLots.length, MAX_LOT_FX) * LOT_STAGGER + 120
			});
		}
	}

	// 3. Newly claimed deeds (when no shops were revealed on the same tick)
	if (!builtLots.length) {
		claimedLots.slice(0, MAX_LOT_FX).forEach((lot, k) => {
			const owner = now.lots[lot]?.owner;
			out.push({
				id: 'landing',
				at: lotAt(lot),
				seat: owner ?? undefined,
				delay: k * 60
			});
		});
	}

	// 4. A deal just struck: crisp spark on both traders' panels
	if (now.deals.length > was.deals.length) {
		const deal = now.deals[now.deals.length - 1];
		out.push({ id: 'spark', at: seatAt(deal.offer.from), px: PANEL_PX, delay: 60 });
		if (deal.offer.to !== null && deal.offer.to !== deal.offer.from) {
			out.push({ id: 'spark', at: seatAt(deal.offer.to), px: PANEL_PX, delay: 140 });
		}
	}

	return out;
}
