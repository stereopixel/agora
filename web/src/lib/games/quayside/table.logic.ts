// Pure reading of a Quayside view for the table: offers, deals and what changed. No state.
import {
	MAP,
	TRADES,
	marks,
	type Bundle,
	type LotState,
	type Offer,
	type PublicView
} from '#lib/engine/quayside.js';
import type { Status } from '../watch.svelte.js';

/** One of your offers someone turned down, in the year it happened. */
export interface Refused {
	offer: Offer;
	year: number;
}

/** Whether `seat` still has everything in `b`. */
export function holds(pub: PublicView | null, seat: number, b: Bundle): boolean {
	if (!pub) return false;
	return (
		b.money <= pub.money[seat] &&
		b.lots.every((l) => pub.lots[l]?.owner === seat) &&
		b.tiles.every((t) => pub.tiles[seat]?.some((x) => x.card === t))
	);
}

/** An offer that can still be met by both sides. */
export const validOffer = (pub: PublicView | null, o: Offer): boolean =>
	holds(pub, o.from, o.give) && (o.to === null || holds(pub, o.to, o.take));

/** Why you can't take an offer to anyone (`tiles`: the ones that meet it, null if you lack one). */
export function cannotAccept(
	pub: PublicView | null,
	me: number,
	o: Offer,
	tiles: unknown[] | null
): string | null {
	if (o.to !== null || o.from === me || !pub) return null;
	if (!tiles) return "You don't hold the tiles it asks for.";
	if (o.take.money > pub.money[me]) return "You don't have the money it asks for.";
	return null;
}

/** Under the offer floating over the board on phones: what else is waiting in Table. */
export function offersLine(book: {
	toMe: readonly unknown[];
	toPick: readonly { takers: readonly unknown[] }[];
	mine: readonly unknown[];
}): string {
	return (
		[
			book.toMe.length > 1
				? `${book.toMe.length - 1} more ${book.toMe.length === 2 ? 'offer' : 'offers'} to you`
				: '',
			book.toPick.length && book.toMe.length
				? `${book.toPick[0].takers.length} would take your offer`
				: book.mine.length
					? `${book.mine.length} open ${book.mine.length === 1 ? 'offer' : 'offers'} of yours`
					: ''
		]
			.filter(Boolean)
			.join(' · ') + ' · see Table'
	);
}

/** "a, b and c" (watch.svelte's `list`, which a plain test can't load). */
function list(names: string[]): string {
	if (names.length <= 1) return names[0] ?? '';
	return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** A bundle in words, naming each tile's trade where the table knows it. */
export function bundleText(b: Bundle, tileTrades: readonly [number, number | null][]): string {
	const parts = [
		...b.lots.map((l) => `lot ${l + 1}`),
		...b.tiles.map((c) => {
			const t = tileTrades.find(([x]) => x === c)?.[1];
			return t !== undefined && t !== null ? `a ${TRADES[t].name} tile` : 'a tile';
		}),
		...(b.money ? [marks(b.money)] : [])
	];
	return parts.length ? list(parts) : 'nothing';
}

/** Each seat's public tallies, in the order of the mat's stats (lots, shops, tiles). */
export const tallies = (pub: PublicView | null, s: number): number[] => [
	pub?.lots.filter((l) => l.owner === s).length ?? 0,
	pub?.shops[s] ?? 0,
	pub?.tiles[s]?.length ?? 0
];

/** Lots that changed owner or got built, in the order they land (by owner, then lot). */
export function changedLots(prev: readonly LotState[], lots: readonly LotState[]): number[] {
	const changed = lots.flatMap((l, i) =>
		l.owner !== prev[i]?.owner || l.shop !== prev[i]?.shop ? [i] : []
	);
	return changed.sort((a, b) => (lots[a].owner ?? -1) - (lots[b].owner ?? -1) || a - b);
}

/** The quarter a lot lies in. */
export const quarterOf = (lot: number): string => MAP.quarters[MAP.lots[lot].quarter].name;

/** What the prompt's attention depends on. */
export interface Moment {
	tone: Status['tone'];
	phase: string;
	/** An offer to you, or takers of yours, wait for an answer. */
	offerWaiting: boolean;
	/** The table waits on you alone. */
	lastOne: boolean;
	/** Your move is being sent. */
	busy: boolean;
}

/**
 * How hard the prompt calls for you: `urgent` keeps pulsing until you act; `open` (trading and
 * building, at your own pace) pulses briefly and stays lit; nothing when it isn't you.
 */
export function urgency(m: Moment): 'urgent' | 'open' | undefined {
	if (m.tone !== 'turn' || m.busy) return undefined;
	return m.phase === 'keeping' || m.offerWaiting || m.lastOne ? 'urgent' : 'open';
}
