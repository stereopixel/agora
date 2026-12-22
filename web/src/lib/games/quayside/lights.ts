/**
 * What a Quayside trade lights (`design/table/spotlight.svelte.ts`), seen from your seat: what
 * leaves you is `give` in your colour, what comes to you `take` in theirs. Lots light on the
 * board, tiles in the hand they sit in, a tile asked of anyone by trade on every tile of that
 * trade you hold, and money on your purse only (other players' money is secret).
 */
import type { Lit, Spotlight } from '#lib/design/table/spotlight.svelte.js';
import type { Bundle, Offer } from '#lib/engine/quayside.js';

function side(b: Bundle, role: Lit['role'], seat: number, money: number | null): Lit[] {
	return [
		...b.lots.map((id) => ({ kind: 'lot', id, role, seat })),
		...b.tiles.map((id) => ({ kind: 'tile', id, role, seat })),
		...[...new Set(b.trades)].map((id) => ({ kind: 'trade', id, role, seat })),
		...(b.money && money !== null ? [{ kind: 'money', id: money, role, seat, n: b.money }] : [])
	];
}

/**
 * The pieces of a trade between `from` and `to` (null: anyone), `give` being what `from` gives,
 * as `me` sees them. An offer `me` is in neither side of lights nothing of its money.
 */
export function tradeLights(
	t: { from: number; to: number | null; give: Bundle; take: Bundle },
	me: number
): Lit[] {
	if (t.from === me) {
		const them = t.to ?? me;
		return [...side(t.give, 'give', me, me), ...side(t.take, 'take', them, me)];
	}
	const mine = t.to === me || t.to === null;
	return [
		...side(t.give, 'take', t.from, mine ? me : null),
		...side(t.take, 'give', mine ? me : t.from, mine ? me : null)
	];
}

/** An offer's pieces, for `me`. */
export const offerLights = (o: Offer, me: number) => tradeLights(o, me);

/**
 * The light on a hand's tiles of one trade (they show as one pile): one of its cards in the
 * trade, or, in your own hand (`mine`), a tile of that trade asked of anyone.
 */
export function pileLit(
	spot: Spotlight | undefined,
	hand: readonly { card: number; trade: number | null }[],
	trade: number,
	mine: boolean
): Lit | undefined {
	if (!spot) return undefined;
	for (const t of hand)
		if (t.trade === trade && spot.of('tile', t.card)) return spot.of('tile', t.card);
	return mine ? spot.of('trade', trade) : undefined;
}
