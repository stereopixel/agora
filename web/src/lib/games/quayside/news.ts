/**
 * What a Quayside player may keep until dismissed (`prefs.keepNews`): the year's income, deals
 * struck, deeds opened and shop tiles drawn. The view has no event list, so each is read from how
 * it changed. Pure.
 */
import type { DeltaPart } from '#lib/design/table/Delta.svelte';
import {
	TRADES,
	marksShort,
	type Bundle,
	type Offer,
	type PublicView
} from '#lib/engine/quayside.js';
import type { NewsItem, NewsLine } from '../news.js';
import { QS } from './symbols.js';
import { bundleText } from './table.logic.js';

const LOT = QS.of.lot.glyph.d;
const COIN = QS.of.money.glyph.d;
const TILE = QS.of.tile.glyph.d;

export interface NewsCtx {
	who: (seat: number) => string;
}
type View = Pick<PublicView, 'history' | 'deals' | 'lots' | 'tiles' | 'tileTrades'>;

const lotsPart = (seat: number, n: number): DeltaPart => ({
	n,
	color: `var(--seat-${seat})`,
	icon: LOT,
	label: QS.of.lot.name[Math.abs(n) === 1 ? 0 : 1]
});
const coinPart = (seat: number, n: number): DeltaPart => ({
	n,
	text: marksShort(Math.abs(n)),
	color: `var(--seat-${seat})`,
	icon: COIN,
	label: QS.of.money.name[1]
});
const tilePart = (n: number): DeltaPart => ({
	n,
	color: 'var(--back-a)',
	icon: TILE,
	label: QS.of.tile.name[Math.abs(n) === 1 ? 0 : 1]
});

function dealNews(o: Offer & { to: number }, pub: View, c: NewsCtx): NewsItem {
	const side = (seat: number, got: Bundle, gave: Bundle): NewsLine => {
		const parts: DeltaPart[] = [];
		for (const [b, sign] of [
			[got, 1],
			[gave, -1]
		] as const) {
			if (b.lots.length) parts.push(lotsPart(seat, sign * b.lots.length));
			if (b.tiles.length) parts.push(tilePart(sign * b.tiles.length));
			if (b.money) parts.push(coinPart(seat, sign * b.money));
		}
		const order = (p: DeltaPart) => (p.icon === LOT ? 0 : p.icon === TILE ? 1 : 2);
		return { seat, who: c.who(seat), parts: parts.sort((a, b) => order(a) - order(b)) };
	};
	const text = (b: Bundle) => bundleText(b, pub.tileTrades);
	return {
		title: `${c.who(o.from)} and ${c.who(o.to)} made a deal`,
		note: `${c.who(o.from)} gave ${text(o.give)} for ${text(o.take)}.`,
		lines: [side(o.from, o.take, o.give), side(o.to, o.give, o.take)]
	};
}

function deedNews(was: View, pub: View, c: NewsCtx): NewsItem | null {
	const seats = pub.tiles.map((_, seat) => ({
		seat,
		lots: pub.lots.flatMap((l, i) => (l.owner === seat && was.lots[i]?.owner === null ? [i] : []))
	}));
	const got = seats.filter((s) => s.lots.length);
	if (!got.length) return null;
	return {
		title: 'Deeds opened',
		note: got
			.map(
				(s) =>
					`${c.who(s.seat)}: ${s.lots.length === 1 ? 'lot' : 'lots'} ${s.lots.map((l) => l + 1).join(', ')}.`
			)
			.join(' '),
		lines: got.map((s) => ({
			seat: s.seat,
			who: c.who(s.seat),
			parts: [lotsPart(s.seat, s.lots.length)]
		}))
	};
}

function tileNews(was: View, pub: View, c: NewsCtx): NewsItem | null {
	const known = new Set(was.tiles.flat().flatMap((t) => (t.trade === null ? [] : [t.card])));
	const lines = pub.tiles.flatMap((tiles, seat) => {
		const drawn = tiles.filter((t) => t.trade !== null && !known.has(t.card));
		const trades = [...new Set(drawn.map((t) => t.trade!))];
		const parts = trades.map((trade) => {
			const n = drawn.filter((t) => t.trade === trade).length;
			return { n, color: `var(--trade-${trade})`, icon: TILE, label: TRADES[trade].name };
		});
		return parts.length ? [{ seat, who: c.who(seat), parts }] : [];
	});
	return lines.length ? { title: 'Shop tiles drawn', lines } : null;
}

function incomeNews(year: number, paid: readonly number[], c: NewsCtx): NewsItem | null {
	const lines = paid
		.map((amount, seat) => ({ amount, seat }))
		.filter((p) => p.amount > 0)
		.sort((a, b) => b.amount - a.amount || a.seat - b.seat)
		.map((p) => ({ seat: p.seat, who: c.who(p.seat), parts: [coinPart(p.seat, p.amount)] }));
	return lines.length ? { title: `Year ${year + 1} income`, lines } : null;
}

/** The updates between two views, oldest first; none for the first view. */
export function newsBetween(was: View | null, pub: View, c: NewsCtx): NewsItem[] {
	if (!was) return [];
	const deals = pub.deals
		.slice(was.deals.length)
		.flatMap((d) =>
			d.offer.to === null ? [] : [dealNews({ ...d.offer, to: d.offer.to }, pub, c)]
		);
	const income = pub.history
		.slice(was.history.length)
		.map((paid, i) => incomeNews(was.history.length + i, paid, c));
	return [deedNews(was, pub, c), tileNews(was, pub, c), ...deals, ...income].filter(
		(n) => n !== null
	);
}
