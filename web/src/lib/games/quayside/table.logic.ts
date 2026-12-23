// Pure reading of a Quayside view for the table: offers, deals and the prompt. No state.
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

/**
 * What became of one of your offers that vanished while trading: it ran out of time, went through,
 * can't be met any more (or was open to anyone and nobody took it), or the player it was to turned
 * it down. The game keeps no record of declines, so a valid offer to one player that vanished
 * without a deal was refused: that one is kept in your Offers, stamped, until you act on it.
 */
export type Fate = 'expired' | 'accepted' | 'lapsed' | 'refused';
export function fateOf(
	o: Pick<Offer, 'to'>,
	seen: { timedOut: boolean; dealt: boolean; valid: boolean }
): Fate {
	if (seen.timedOut) return 'expired';
	if (seen.dealt) return 'accepted';
	if (!seen.valid || o.to === null) return 'lapsed';
	return 'refused';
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

/** What a lot is, in words, for a screen reader. `planned`: the trade you plan there. */
export function lotLabel(
	lot: number,
	s: LotState | undefined,
	c: { me: number; name: (seat: number) => string; planned?: number; open: boolean }
): string {
	const owner = s?.owner ?? null;
	const whose = owner === null ? 'unowned' : owner === c.me ? 'yours' : `${c.name(owner)}'s`;
	const shop = s?.shop ?? null;
	const what =
		shop !== null
			? `${TRADES[shop].name} shop`
			: c.planned !== undefined
				? `${TRADES[c.planned].name} planned${c.open ? ' (tap to take back)' : ', sealed'}`
				: 'empty';
	return `Lot ${lot + 1}, ${quarterOf(lot)}, ${whose}, ${what}`;
}
