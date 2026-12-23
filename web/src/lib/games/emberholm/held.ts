/**
 * The table as far as its story has told it (`story.ts`, docs/motion.md): each key a step holds
 * back puts the old value into the view, so every part of the table (the board, the hand, the
 * mats, the dice) just draws the view it is given. Pure.
 *
 * Hands are held as amounts, not totals: a payout of three hexes is three keys, and the counts
 * climb as each one lands.
 */
import { ZERO } from '#lib/engine/emberholm.js';
import type { AshSeat, Guard } from '#lib/engine/ashfleet.js';
import type {
	Building,
	Counts,
	PrivateView,
	PublicView,
	SeatView,
	Terrain
} from '#lib/engine/emberholm.js';

/** A seat's cards not told yet: `n` more (or, negative, fewer) than it shows. */
export interface HeldFlow {
	seat: number;
	field: 'cards' | 'devs' | 'shields' | 'held';
	n: number;
	/** The same by good, when the table knows. */
	goods: Counts | null;
}
export interface HeldDice {
	dice: [number, number] | null;
	event: number | null;
	turn: number;
	lead: number | null;
}
export interface HeldHex {
	terrain: Terrain;
	token: number | null;
}

type Held = ReadonlyMap<string, unknown>;

/** `list` with the values held under `<kind>:<index>`. */
function patched<T>(list: T[], held: Held, kind: string): T[] {
	let out = list;
	for (const [k, v] of held) {
		if (!k.startsWith(`${kind}:`)) continue;
		if (out === list) out = [...list];
		out[Number(k.slice(kind.length + 1))] = v as T;
	}
	return out;
}

/** Your hand without what is still in the air (new cards go to the end of each list). */
function handOf(
	priv: PrivateView,
	counts: Counts,
	coming: { devs: number; held: number }
): PrivateView {
	const { devs, ashfleet: ash } = priv;
	return {
		...priv,
		counts,
		devs: coming.devs ? devs.slice(0, Math.max(0, devs.length - coming.devs)) : devs,
		ashfleet:
			ash && coming.held
				? { ...ash, held: ash.held.slice(0, Math.max(0, ash.held.length - coming.held)) }
				: ash
	};
}

export function heldView<V extends { pub: PublicView | null; priv: PrivateView | null }>(
	view: V,
	held: Held
): V {
	const { pub, priv } = view;
	if (!pub || !held.size) return view;
	const players: SeatView[] = pub.players.map((p) => ({ ...p }));
	const ashPlayers: AshSeat[] | null = pub.ashfleet?.players.map((p) => ({ ...p })) ?? null;
	let counts = priv?.counts ?? null;
	// cards on their way to your own hand: not in it until they land
	const coming = { devs: 0, held: 0 };
	for (const [k, v] of held) {
		if (!k.startsWith('flow:')) continue;
		const f = v as HeldFlow;
		if (f.field === 'cards' || f.field === 'devs')
			players[f.seat][f.field] = Math.max(0, players[f.seat][f.field] - f.n);
		else if (ashPlayers)
			ashPlayers[f.seat][f.field] = Math.max(0, ashPlayers[f.seat][f.field] - f.n);
		if (f.seat === priv?.seat && f.n > 0 && (f.field === 'devs' || f.field === 'held'))
			coming[f.field] += f.n;
		if (f.goods && counts && f.seat === priv?.seat)
			counts = counts.map((c, g) => Math.max(0, c - f.goods![g]));
	}
	// a city track's level, until its card has filled in (`level:<seat>:<track>`)
	for (const [k, v] of held) {
		if (!ashPlayers || !k.startsWith('level:')) continue;
		const [, seat, track] = k.split(':').map(Number);
		const levels = [...ashPlayers[seat].levels] as AshSeat['levels'];
		levels[track] = v as number;
		ashPlayers[seat].levels = levels;
	}
	const dice = held.get('dice') as HeldDice | undefined;
	const hexes = [...held].filter(([k]) => k.startsWith('hex:'));
	const terrain = [...pub.terrain];
	const tokens = [...pub.tokens];
	for (const [k, v] of hexes) {
		const h = Number(k.slice(4));
		terrain[h] = (v as HeldHex).terrain;
		tokens[h] = (v as HeldHex).token;
	}
	const a = pub.ashfleet;
	// what moves more than once in a story (the fleet sails, then lands; the robber lifts off, then
	// stands): the earliest place still held is where it is
	const place = (kind: string) =>
		[...held]
			.filter(([k]) => k.startsWith(`${kind}:`))
			.sort(
				([x], [y]) => Number(x.slice(kind.length + 1)) - Number(y.slice(kind.length + 1))
			)[0]?.[1] as number | undefined;
	return {
		...view,
		priv: priv && handOf(priv, counts!, coming),
		pub: {
			...pub,
			players,
			terrain,
			tokens,
			robber: place('robber') ?? pub.robber,
			buildings: patched<Building | null>(pub.buildings, held, 'corner'),
			roads: patched<number | null>(pub.roads, held, 'side'),
			...(dice && { dice: dice.dice, turn: dice.turn, lead: dice.lead }),
			ashfleet: a && {
				...a,
				players: ashPlayers!,
				guards: patched<Guard | null>(
					(held.get('guards') as (Guard | null)[] | undefined) ?? a.guards,
					held,
					'guard'
				),
				metropolises: patched<number | null>(
					a.metropolises,
					held,
					'metro'
				) as typeof a.metropolises,
				palisades: patched<boolean>(a.palisades, held, 'palisade'),
				fleet: place('fleet') ?? a.fleet,
				event: dice ? dice.event : a.event
			},
			tidewild: pub.tidewild && {
				...pub.tidewild,
				ships: patched<number | null>(pub.tidewild.ships, held, 'ship'),
				corsair: place('corsair') ?? pub.tidewild.corsair
			}
		}
	};
}

/** How much of each good a step's flights have landed in `me`'s hand so far. */
export function landedOf(
	hold: Readonly<Record<string, unknown>> | undefined,
	held: { has(key: string): boolean },
	me: number
): number[] {
	const net = [...ZERO];
	for (const [k, v] of Object.entries(hold ?? {})) {
		const f = v as HeldFlow;
		if (!k.startsWith('flow:') || f.seat !== me || !f.goods || held.has(k)) continue;
		f.goods.forEach((n, g) => (net[g] += n));
	}
	return net;
}
