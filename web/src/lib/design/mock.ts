import type { PublicProfile } from '#lib/profile/profile.svelte.js';
import type { HistoryEntry } from '#lib/profile/history.js';
/**
 * Made-up tables for the design prototype (`/design`): each screen in each state it can be in,
 * without a network or an engine. Only the prototype imports this.
 */
import type { Me } from '#lib/account/api.js';
import type { GameId, Snapshot, Stage } from '#lib/engine/index.js';
import { faceOf, type HandCard, type PrivateView, type PublicView } from '#lib/engine/hearts.js';
import type { NetReport } from '#lib/net/diagnose.js';
import type { RoomState } from '#lib/protocol/room.js';
import type { Bundle } from '#lib/screens/shop/CoinBundles.svelte';
import { ITEMS } from '#lib/skins/catalog.js';
import { resolveLooks, type Skins } from '#lib/skins/resolve.js';
import { BOARDS } from '#lib/games/briarwood/data.js';
import type { HomeGame } from '#lib/screens/Home.svelte';
import type { LobbySeat } from '#lib/screens/Lobby.svelte';

export const SHELF: HomeGame[] = [
	{
		id: 'hearts',
		name: 'Hearts',
		blurb:
			'Four players, thirteen tricks a hand. Dodge every heart and the queen of spades, or take them all and shoot the moon.',
		seats: [4, 4],
		time: '20–40 min'
	},
	{
		id: 'quayside',
		name: 'Quayside',
		blurb:
			'Buy lots around the harbour, open shops next to your own and trade for everything else. Bigger businesses pay far better.',
		seats: [3, 5],
		time: '45–60 min'
	},
	{
		id: 'emberholm',
		name: 'Emberholm',
		blurb:
			'Settle a volcanic island: build settlements where the land meets, trade what the dice bring and race to ten points.',
		seats: [3, 6],
		time: '60–90 min'
	}
];

export const NAMES = ['You', 'Ada', 'Basil', 'Cleo'];

const card = (id: number): HandCard => ({ card: id, face: faceOf(id) });
const c = (suit: number, rank: number) => suit * 13 + rank - 2;
const C = 0,
	D = 1,
	S = 2,
	H = 3;

export type HeartsState =
	| 'passing'
	| 'playing'
	| 'waiting'
	| 'lead'
	| 'away'
	| 'vote'
	| 'kick'
	| 'reconnecting'
	| 'won'
	| 'forfeit'
	| 'cheat';

export function heartsRoom(state: HeartsState): RoomState {
	const passing = state === 'passing';
	const hand = passing
		? [
				c(C, 3),
				c(C, 9),
				c(C, 13),
				c(D, 4),
				c(D, 11),
				c(D, 14),
				c(S, 5),
				c(S, 12),
				c(S, 14),
				c(H, 2),
				c(H, 7),
				c(H, 10),
				c(H, 13)
			]
		: [c(C, 9), c(C, 13), c(D, 4), c(D, 11), c(S, 5), c(S, 12), c(H, 7), c(H, 10), c(H, 13)];
	const done = state === 'won' || state === 'forfeit' || state === 'cheat';
	const trick =
		state === 'lead' || passing
			? []
			: [
					{ seat: 2, face: faceOf(c(C, 6)) },
					{ seat: 3, face: faceOf(c(C, 12)) }
				];
	const pub: PublicView = {
		phase: passing ? 'passing' : done && state === 'won' ? 'finished' : 'playing',
		declined: [false, false, false, false],
		handNumber: passing ? 2 : 3,
		passDirection: 'left',
		handSizes: passing ? [13, 13, 13, 13] : [9, 9, 8, 8],
		passed: [false, true, false, true],
		turn: passing ? null : 0,
		trick,
		tricksDone: passing ? 0 : 4,
		heartsBroken: !passing,
		handPoints: passing ? [0, 0, 0, 0] : [0, 1, 0, 2],
		scores: state === 'won' ? [38, 51, 50, 43] : [18, 24, 6, 4],
		lastTrick: null,
		history:
			state === 'won'
				? [
						{ points: [3, 13, 6, 4], moon: null, revoke: null },
						{ points: [26, 0, 26, 26], moon: 1, revoke: null },
						{ points: [0, 17, 4, 5], moon: null, revoke: null },
						{ points: [9, 8, 9, 0], moon: null, revoke: null },
						{ points: [0, 13, 5, 8], moon: null, revoke: null }
					]
				: [
						{ points: [3, 13, 6, 4], moon: null, revoke: null },
						{ points: [15, 11, 0, 0], moon: null, revoke: null }
					],
		outcome:
			state === 'won'
				? [
						{ seat: 0, score: 38, rank: 1 },
						{ seat: 3, score: 43, rank: 2 },
						{ seat: 2, score: 50, rank: 3 },
						{ seat: 1, score: 51, rank: 4 }
					]
				: null
	};
	const priv: PrivateView = { seat: 0, hand: hand.map(card), passing: null };
	const legal = passing
		? [{ type: 'pass', cards: [hand[0], hand[1], hand[2]] }]
		: state === 'playing' || state === 'away' || state === 'vote'
			? [
					{ type: 'play', card: c(C, 9) },
					{ type: 'play', card: c(C, 13) }
				]
			: state === 'lead'
				? hand.map((card) => ({ type: 'play', card }))
				: [];
	const stage: Stage =
		state === 'won'
			? { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false }
			: state === 'forfeit'
				? {
						kind: 'done',
						reason: 'seat 2: left the table',
						cheaters: [],
						abandoned: [2],
						noContest: false
					}
				: state === 'cheat'
					? { kind: 'done', reason: null, cheaters: [3], abandoned: [], noContest: false }
					: { kind: 'playing' };
	const snapshot: Snapshot = {
		me: 0,
		stage,
		activity: done ? 'done' : 'playing',
		waitingOn: passing
			? [0, 2]
			: state === 'away' || state === 'vote' || state === 'waiting'
				? [1]
				: [0],
		logLen: 120,
		digest: 'mock',
		fingerprints: ['RIVER-OAK-71', 'MOSS-LARK-12', 'DUNE-FERN-40', 'SALT-PINE-09'],
		public: pub,
		private: priv,
		legal: state === 'away' || state === 'vote' || state === 'waiting' ? [] : legal,
		rejections: [],
		rejectionCount: 0,
		achievements: [],
		handedOver: [],
		stall: state === 'vote' ? { seats: [1], voted: [2], needed: [0, 2, 3] } : null,
		kicked: [],
		kick: state === 'kick' ? { seat: 3, voted: [2], needed: [0, 1, 2] } : null
	};
	return {
		phase: state === 'reconnecting' ? 'reconnecting' : 'playing',
		code: 'K7QXM',
		isHost: false,
		epoch: 0,
		hostSeat: 2,
		seat: 0,
		room: { code: 'K7QXM', id: 'mock', game: 'hearts', seats: 4, config: { targetScore: 50 } },
		players: NAMES.map((name, seat) => ({
			seat,
			name: seat === 0 ? 'Rita' : name,
			online: !(seat === 1 && (state === 'away' || state === 'vote')),
			bot: false,
			token: ''
		})),
		snapshot,
		busy: false,
		message: null,
		refusal: null,
		private: false,
		locked: false,
		mesh: [1, 2, 3],
		deposed: [],
		badges: [],
		looks: [],
		trace: []
	};
}

export function lobbySeats(n: number): LobbySeat[] {
	const all: LobbySeat[] = [
		{
			seat: 0,
			name: 'Rita',
			bot: false,
			online: true,
			you: true,
			host: true,
			avatar: PROFILES[0]!.avatar,
			title: PROFILES[0]!.title
		},
		{
			seat: 1,
			name: 'Ada',
			bot: false,
			online: true,
			you: false,
			host: false,
			avatar: PROFILES[1]!.avatar,
			title: PROFILES[1]!.title
		},
		{ seat: 2, name: 'Basil', bot: true, online: true, you: false, host: false },
		{
			seat: 3,
			name: 'Cleo',
			bot: false,
			online: true,
			you: false,
			host: false,
			avatar: PROFILES[3]!.avatar,
			title: PROFILES[3]!.title
		}
	];
	return all.slice(0, n);
}

export const REPORTS: Record<'good' | 'poor', NetReport> = {
	good: {
		verdict: 'good',
		headline: 'Ready to play',
		advice: [
			'Direct connections should work, with a relay to fall back on.',
			"If a friend still can't join, ask them to run this test too."
		],
		checks: [
			{
				label: 'Signaling server',
				ok: true,
				detail: 'Reached this site (agora.example/peerjs) in 84 ms'
			},
			{
				label: 'Public address (STUN)',
				ok: true,
				detail: 'Found: other players can try to reach you directly'
			},
			{ label: 'Your router (NAT)', ok: true, detail: 'Friendly: keeps one public port' },
			{ label: 'Relay (TURN)', ok: true, detail: 'Reachable: a fallback when direct fails' }
		],
		text: 'Agora network test (prototype)\nVerdict: Ready to play'
	},
	poor: {
		verdict: 'poor',
		headline: 'Your router makes direct connections hard',
		advice: [
			"It gives every connection a different public port, which mobile data and some routers do. Players on friendly networks may still reach you, but two strict networks usually can't meet without a relay.",
			"If a friend still can't join, ask them to run this test too."
		],
		checks: [
			{ label: 'Signaling server', ok: true, detail: 'Reached the PeerJS public server in 212 ms' },
			{
				label: 'Public address (STUN)',
				ok: true,
				detail: 'Found: other players can try to reach you directly'
			},
			{
				label: 'Your router (NAT)',
				ok: false,
				detail: 'Strict: a new public port for every player'
			},
			{ label: 'Relay (TURN)', ok: null, detail: 'None set up on this site' }
		],
		text: 'Agora network test (prototype)\nVerdict: Your router makes direct connections hard'
	}
};

/**
 * A year's income, for `/design`: the building view without its last year's income, then with it,
 * so the table plays the payout (`PayoutCard`).
 */
export async function quaysidePayout(): Promise<{ before: RoomState; after: RoomState }> {
	const after = await quaysideRoom('building');
	const pub = after.snapshot!.public as { history: number[][] };
	const before: RoomState = {
		...after,
		snapshot: {
			...after.snapshot!,
			public: { ...pub, history: pub.history.slice(0, -1) }
		}
	};
	return { before, after };
}

export type QuaysideState = 'keeping' | 'trading' | 'building' | 'finished' | 'open';

/**
 * Seat 0 at four moments of one real game (`quayside-views.json`, made by the engine:
 * `DUMP_VIEWS=1 cargo test -p game_quayside --test sim design_views`).
 */
export async function quaysideRoom(state: QuaysideState): Promise<RoomState> {
	const views = (await import('./quayside-views.json')).default as Record<
		Exclude<QuaysideState, 'open'>,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	let v = views[state === 'open' ? 'trading' : state];
	if (state === 'open') {
		// Offers to anyone: one you could take, and one of yours that two players would take.
		const pub = v.public as { offers: unknown[] };
		const offers = [
			{
				id: 20,
				from: 2,
				to: null,
				give: { lots: [23], tiles: [], money: 0, trades: [] },
				take: { lots: [], tiles: [], money: 30_000, trades: [7] },
				takers: [{ seat: 3, give: [] }],
				declined: []
			},
			{
				id: 21,
				from: 0,
				to: null,
				give: { lots: [], tiles: [133], money: 0, trades: [] },
				take: { lots: [], tiles: [], money: 5_000, trades: [] },
				takers: [
					{ seat: 1, give: [] },
					{ seat: 3, give: [] }
				],
				declined: [2]
			}
		];
		v = { ...v, public: { ...pub, offers } };
	}
	const done = state === 'finished';
	const snapshot: Snapshot = {
		me: 0,
		stage: done
			? { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false }
			: { kind: 'playing' },
		activity: done ? 'done' : 'playing',
		waitingOn: v.waitingOn,
		logLen: 300,
		digest: 'mock',
		fingerprints: ['RIVER-OAK-71', 'MOSS-LARK-12', 'DUNE-FERN-40', 'SALT-PINE-09'],
		public: v.public,
		private: v.private,
		legal: v.legal,
		rejections: [],
		rejectionCount: 0,
		achievements: [],
		handedOver: [],
		stall: null,
		kicked: [],
		kick: null
	};
	return {
		phase: 'playing',
		code: 'K7QXM',
		isHost: false,
		epoch: 0,
		hostSeat: 2,
		seat: 0,
		room: { code: 'K7QXM', id: 'mock', game: 'quayside', seats: 4, config: {} },
		players: NAMES.map((name, seat) => ({
			seat,
			name: seat === 0 ? 'Rita' : name,
			online: true,
			bot: false,
			token: ''
		})),
		snapshot,
		busy: false,
		message: null,
		refusal: null,
		private: false,
		locked: false,
		mesh: [1, 2, 3],
		deposed: [],
		badges: [],
		looks: [],
		trace: []
	};
}

export type EmberholmState =
	| 'opening'
	| 'main'
	| 'offer'
	| 'discard'
	| 'robber'
	| 'finished'
	| 'open'
	| 'taking'
	| 'large'
	| 'second'
	| 'ashMain'
	| 'ashNear'
	| 'ashAnswer'
	| 'ashSecond'
	| 'ashCity'
	| 'ashHeld'
	| 'ashLost'
	| 'tideMain'
	| 'tidePick'
	| 'tideFog'
	| 'tideSix'
	| 'tideAsh'
	| 'tideWeavers'
	| 'tideKin'
	| 'tideWorks'
	| 'tideKeeps';

/** Six seats for the large island (`large`, `second`). */
const LARGE_NAMES = [...NAMES, 'Dara', 'Emil'];

/**
 * Seat 0 at six moments of one real game, and two of a six-seat one on the large island
 * (`emberholm-views.json`, made by the engine:
 * `DUMP_VIEWS=1 cargo test -p game_emberholm --test sim design_views`).
 */
export async function emberholmRoom(state: EmberholmState): Promise<RoomState> {
	const views = (await import('./emberholm-views.json')).default as unknown as Record<
		Exclude<EmberholmState, 'open' | 'taking' | 'ashCity' | 'ashHeld' | 'ashLost'>,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	let v =
		views[
			state === 'open'
				? 'main'
				: state === 'taking'
					? 'offer'
					: state === 'ashCity'
						? 'ashMain'
						: state === 'ashHeld' || state === 'ashLost'
							? 'ashNear'
							: state
		];
	const pub = v.public as { offers: unknown[]; current: number };
	if (state === 'open')
		// Your offer to anyone, which two players would take.
		v = {
			...v,
			public: {
				...pub,
				offers: [
					{
						id: 20,
						from: 0,
						to: null,
						give: [5],
						gives: [1, 0, 0, 0, 0],
						want: [0, 1, 0, 0, 0],
						takers: [
							{ seat: 1, give: [40] },
							{ seat: 3, give: [41] }
						],
						declined: [2]
					}
				]
			}
		};
	if (state === 'taking')
		// The player on turn asks anyone: one taker so far.
		v = {
			...v,
			public: {
				...pub,
				offers: [
					{
						id: 21,
						from: pub.current,
						to: null,
						give: [38],
						gives: [0, 0, 1, 0, 0],
						want: [1, 0, 0, 0, 0],
						takers: [{ seat: 3, give: [42] }],
						declined: []
					}
				]
			}
		};
	const done = state === 'finished';
	const six =
		state === 'large' || state === 'second' || state === 'ashSecond' || state === 'tideSix';
	const seen = v.public as { expansions: string[]; tidewild?: { scenario: string } | null };
	const config = {
		ashfleet: seen.expansions.includes('ashfleet'),
		tidewild: seen.tidewild?.scenario ?? null
	};
	return {
		...rs,
		room: {
			...rs.room!,
			game: 'emberholm',
			seats: six ? 6 : rs.room!.seats,
			config
		},
		players: six
			? LARGE_NAMES.map((name, seat) => ({ seat, name, online: true, bot: false, token: '' }))
			: rs.players,
		snapshot: {
			...rs.snapshot!,
			stage: done
				? { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false }
				: { kind: 'playing' },
			activity: done ? 'done' : 'playing',
			waitingOn: v.waitingOn,
			public: v.public,
			private: v.private,
			legal: v.legal
		}
	};
}

/**
 * A roll and what it pays, for `/design`: your turn (`main`) just before and just after. With
 * `more`, a purchase and a bank trade follow, so several updates queue up. Made-up events.
 */
export async function emberholmProduction(
	more = false
): Promise<{ before: RoomState; after: RoomState }> {
	const before = await emberholmRoom('main');
	type Pub = {
		seq: number;
		events: unknown[];
		current: number;
		buildings: ({ owner: number } | null)[];
	};
	const pub = before.snapshot!.public as Pub;
	const { MAPS } = await import('#lib/engine/emberholm.js');
	// the first building of each seat is paid by a hex beside it
	const paid = new Map<number, number>();
	pub.buildings.forEach((b, c) => {
		if (b && !paid.has(b.owner)) paid.set(b.owner, MAPS.standard.corners[c].hexes[0]);
	});
	const one = (good: number) => [0, 1, 2, 3, 4, 5, 6, 7].map((g) => (g === good ? 1 : 0));
	const from = [...paid].map(([seat, hex]) => ({ seat, hex, counts: one(seat % 5) }));
	const events = [
		{ type: 'rolled', seat: pub.current, dice: [3, 5] },
		{ type: 'produced', gains: from.map((y) => [y.seat, y.counts]), from },
		...(more
			? [
					{ type: 'bought', seat: 1 },
					{ type: 'banked', seat: 2, gave: one(0).map((n) => n * 4), got: 3 }
				]
			: [])
	];
	const now: Pub & { dice: number[] } = {
		...pub,
		dice: [3, 5],
		seq: pub.seq + events.length,
		events: [...pub.events, ...events].slice(-80)
	};
	return { before, after: { ...before, snapshot: { ...before.snapshot!, public: now } } };
}

/**
 * The fleet landing, for `/design`: the table just before it (`ashNear`, guards up) and just after,
 * with the landing's events, so the table plays them (`LandingOverlay`, `Burning`). `ashHeld`: the
 * island holds and you take a Shield; `ashLost`: the fleet wins and both players with a city (and
 * no guard up) lose it. Made up from a real view (the engine's own landings are tested in Rust).
 */
export async function emberholmLanding(
	state: 'ashHeld' | 'ashLost'
): Promise<{ before: RoomState; after: RoomState }> {
	const before = await emberholmRoom(state);
	type Pub = {
		seq: number;
		events: unknown[];
		current: number;
		buildings: ({ owner: number; city: boolean } | null)[];
		ashfleet: {
			fleet: number;
			fleetSteps: number;
			guards: ({ active: boolean } | null)[];
			players: { strength: number }[];
		};
	};
	const pub = before.snapshot!.public as Pub;
	const held = state === 'ashHeld';
	const strength = held ? [2, 0, 0, 1] : [1, 0, 0, 0];
	const cities = pub.buildings.flatMap((b, c) => (b?.city ? [{ c, owner: b.owner }] : []));
	const was: Pub = {
		...pub,
		ashfleet: {
			...pub.ashfleet,
			fleet: pub.ashfleet.fleetSteps - 1,
			players: pub.ashfleet.players.map((p, i) => ({ ...p, strength: strength[i] }))
		}
	};
	const island = strength.reduce((a, b) => a + b, 0);
	const ash = (event: unknown) => ({ type: 'ash', event });
	const events = [
		{ type: 'rolled', seat: pub.current, dice: [2, 4] },
		ash({ type: 'event', face: 0 }),
		ash({ type: 'fleet', step: pub.ashfleet.fleetSteps }),
		ash({ type: 'attack', fleet: cities.length, island, held }),
		...(held
			? [ash({ type: 'shield', seat: 0 })]
			: cities.map((t) => ash({ type: 'pillaged', seat: t.owner, at: t.c })))
	];
	const now: Pub = {
		...was,
		seq: pub.seq + events.length,
		events: [...pub.events, ...events].slice(-80),
		buildings: held
			? pub.buildings
			: pub.buildings.map((b) => (b?.city ? { ...b, city: false } : b)),
		ashfleet: {
			...was.ashfleet,
			fleet: 0,
			guards: pub.ashfleet.guards.map((g) => (g ? { ...g, active: false } : g)),
			players: was.ashfleet.players.map((p) => ({ ...p, strength: 0 }))
		}
	};
	const at = (p: Pub): RoomState => ({ ...before, snapshot: { ...before.snapshot!, public: p } });
	return { before: at(was), after: at(now) };
}

// ---- account and store -------------------------------------------------------------------------

export const ME: Me = {
	user: { id: 'u1', email: 'ada@example.com', name: '' },
	items: ['hearts-back-ember', 'hearts-pack-club', 'emberholm-edge-gilt'],
	coins: 640,
	orders: [
		{
			id: 'o2',
			item: 'hearts-pack-club',
			status: 'paid',
			amount: 399,
			currency: 'eur',
			paidAt: '2026-11-20T10:00:00Z'
		},
		{
			id: 'o1',
			item: 'hearts-back-ember',
			status: 'paid',
			amount: 199,
			currency: 'eur',
			paidAt: '2026-11-02T18:30:00Z'
		},
		{
			id: 'o0',
			item: 'quayside-rim-copper',
			status: 'refunded',
			amount: 199,
			currency: 'eur',
			paidAt: '2026-10-28T09:15:00Z'
		}
	]
};

/** Every paid skin and pack, priced in coins like `server/store-prices.json`. */
export const COIN_PRICES: Record<string, number> = Object.fromEntries(
	ITEMS.map((item) => [
		item,
		item === 'marchwall-steampunk'
			? 900
			: item.includes('-pack-') || item.startsWith('marchwall-')
				? 400
				: /-(table|board|sea)-/.test(item)
					? 300
					: 200
	])
);

/** The coin bundles on sale. */
export const BUNDLES: Bundle[] = [
	{ productId: 'prod_c500', coins: 500, price: 499, currency: 'eur' },
	{ productId: 'prod_c1100', coins: 1100, price: 999, currency: 'eur' },
	{ productId: 'prod_c2400', coins: 2400, price: 1999, currency: 'eur' },
	{ productId: 'prod_c6500', coins: 6500, price: 4999, currency: 'eur' }
];

// ---- looks (skinned tables) --------------------------------------------------------------------

const owned = (...items: string[]) => ({ items });
/** Skinned tables for `/design`: what every seat would show, from looks and verified badges. */
export const LOOKS: Record<string, { game: GameId; skins: Skins }> = {
	'look-hearts': {
		game: 'hearts',
		skins: resolveLooks(
			'hearts',
			4,
			[
				['hearts-table-felt', 'hearts-back-lagoon'],
				['hearts-back-ember'],
				['hearts-back-graphite'],
				[]
			],
			[owned('hearts-pack-club'), owned('hearts-pack-hearth'), null, null]
		)
	},
	'look-quayside': {
		game: 'quayside',
		skins: resolveLooks(
			'quayside',
			4,
			[
				['quayside-board-lantern', 'quayside-rim-copper'],
				['quayside-rim-brass'],
				['quayside-rim-frost'],
				[]
			],
			[owned('quayside-pack-lantern'), null, owned('quayside-rim-frost'), null]
		)
	},
	'look-emberholm': {
		game: 'emberholm',
		skins: resolveLooks(
			'emberholm',
			4,
			[
				['emberholm-sea-ashfall', 'emberholm-edge-obsidian'],
				['emberholm-edge-gilt'],
				['emberholm-edge-driftwood'],
				[]
			],
			[owned('emberholm-pack-ashfall'), owned('emberholm-edge-gilt'), null, null]
		)
	},
	'look-sandstone': {
		game: 'quayside',
		skins: resolveLooks('quayside', 4, [['quayside-board-sandstone'], ['quayside-rim-brass']], [])
	},
	'look-shallows': {
		game: 'emberholm',
		skins: resolveLooks(
			'emberholm',
			4,
			[['emberholm-sea-shallows', 'emberholm-edge-driftwood']],
			[]
		)
	}
};

/** Made-up players' profiles, seat by seat (Basil is a bot). */
export const PROFILES: PublicProfile[] = [
	{
		name: 'Rita',
		avatar: '0.1.5.1.1',
		title: 'Moon Shooter',
		motto: 'Never passes the queen',
		pins: ['hearts.clean', 'quayside.dealer']
	},
	{
		name: 'Ada',
		avatar: '2.2.3.0.3',
		title: 'Harbour Baron',
		motto: 'Every lot has a price',
		pins: ['quayside.win']
	},
	{ name: 'Basil', avatar: '', title: '', motto: '', pins: [] },
	{
		name: 'Cleo',
		avatar: '4.4.2.3.0',
		title: 'Rules Lawyer',
		motto: 'Actually, R4.3 says…',
		pins: []
	}
];

const DAY = 24 * 3600 * 1000;
const T0 = Date.UTC(2026, 10, 28, 20);
const seatsOf = (
	scores: (number | null)[],
	places: number[],
	names = ['Rita', 'Ada', 'Basil', 'Cleo']
) =>
	scores.map((score, i) => ({
		name: names[i]!,
		avatar: PROFILES[i]?.avatar ?? '',
		bot: names[i] === 'Basil',
		score,
		place: places[i]!
	}));

/** A well-used profile's history (newest first). */
export const HISTORY: HistoryEntry[] = [
	{
		id: 'h1',
		game: 'hearts',
		expansions: [],
		at: T0,
		length: 31 * 60e3,
		practice: false,
		me: 0,
		seats: seatsOf([38, 64, 71, 102], [1, 2, 3, 4]),
		result: 'won',
		earned: ['hearts.win', 'hearts.moon']
	},
	{
		id: 'h2',
		game: 'quayside',
		expansions: [],
		at: T0 - DAY,
		length: 52 * 60e3,
		practice: false,
		me: 0,
		seats: seatsOf([410, 520, 380, null], [2, 1, 3, 4]).slice(0, 3),
		result: 'placed',
		earned: ['quayside.dealer']
	},
	{
		id: 'h3',
		game: 'emberholm',
		expansions: [],
		at: T0 - 2 * DAY,
		length: 74 * 60e3,
		practice: false,
		me: 0,
		seats: seatsOf([10, 7, 6, 8], [1, 3, 4, 2]),
		result: 'won',
		earned: ['emberholm.win']
	},
	{
		id: 'h4',
		game: 'hearts',
		expansions: [],
		at: T0 - 3 * DAY,
		length: 28 * 60e3,
		practice: false,
		me: 0,
		seats: seatsOf([55, 40, 101, 77], [2, 1, 4, 3]),
		result: 'placed',
		earned: ['hearts.clean']
	},
	{
		id: 'h5',
		game: 'hearts',
		expansions: [],
		at: T0 - 5 * DAY,
		length: 25 * 60e3,
		practice: true,
		me: 0,
		seats: seatsOf([20, 66, 101, 90], [1, 2, 4, 3]),
		result: 'won',
		earned: []
	},
	{
		id: 'h6',
		game: 'quayside',
		expansions: [],
		at: T0 - 6 * DAY,
		length: 49 * 60e3,
		practice: false,
		me: 0,
		seats: seatsOf([600, 450, 300, null], [1, 2, 3, 4]).slice(0, 3),
		result: 'won',
		earned: ['quayside.win', 'quayside.shops']
	}
];

export type DustreachState = 'ports' | 'main' | 'fight' | 'finished' | 'track' | 'crowded';

/**
 * Seat 0 at four moments of one real two-player game (`dustreach-views.json`, made by the engine:
 * `DUMP_VIEWS=1 cargo test -p game_dustreach --test sim design_views`).
 */
export async function dustreachRoom(state: DustreachState): Promise<RoomState> {
	const views = (await import('./dustreach-views.json')).default as unknown as Record<
		DustreachState,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	let v = views[state === 'track' || state === 'crowded' ? 'main' : state];
	if (state === 'track') {
		// four seats on the strip, three on one day, the Sleepers further on
		const pub = v.public as {
			players: unknown[];
			pos: number[];
			scores: number[];
			old: number;
			turn: number;
			seats: number;
		};
		const pl = pub.players;
		v = {
			...v,
			public: {
				...pub,
				seats: 4,
				players: [pl[0], pl[1], pl[0], pl[1]],
				pos: [17, 17, 17, 31],
				scores: [3, 5, 2, 8],
				old: 26,
				turn: 2
			}
		};
	}
	if (state === 'crowded') {
		// a mine with a farm and three Sleepers, a Port with a farm and two, three alone, two with a mine
		type Hex = {
			tiles: { face: number | null; damage: number; late: boolean }[];
			farm: unknown;
			resources: number[];
		};
		const pub = v.public as { hexes: Hex[]; players: { port: number | null }[] };
		const hexes = pub.hexes.map((h) => ({ ...h }));
		const tile = (face: number | null, damage = 0) => ({ face, damage, late: false });
		const mine = hexes.findIndex((h) => h.resources.some((r) => r > 0) && !h.tiles.length);
		const mines = hexes
			.map((h, i) => (h.resources.some((r) => r > 0) && !h.tiles.length ? i : -1))
			.filter((i) => i >= 0);
		const port = pub.players[0].port ?? 0;
		hexes[mines[0] ?? mine] = {
			...hexes[mines[0] ?? mine],
			tiles: [tile(0, 1), tile(null), tile(3)],
			farm: { seat: 0, kind: 1, blighted: false }
		};
		hexes[port] = {
			...hexes[port],
			tiles: [tile(3, 1), tile(null)],
			farm: { seat: 1, kind: 0, blighted: true }
		};
		hexes[mines[1]] = { ...hexes[mines[1]], tiles: [tile(0), tile(null), tile(3)] };
		hexes[mines[2]] = { ...hexes[mines[2]], tiles: [tile(3), tile(null)] };
		v = { ...v, public: { ...pub, hexes } };
	}
	const done = state === 'finished';
	return {
		...rs,
		room: {
			...rs.room!,
			game: 'dustreach',
			seats: state === 'track' ? 4 : 2,
			config: { difficulty: 'hard' }
		},
		players: state === 'track' ? rs.players.slice(0, 4) : rs.players.slice(0, 2),
		snapshot: {
			...rs.snapshot!,
			stage: done
				? { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false }
				: { kind: 'playing' },
			activity: done ? 'done' : 'playing',
			waitingOn: v.waitingOn,
			public: v.public,
			private: v.private,
			legal: v.legal
		}
	};
}

export type MarchwallState = 'place' | 'closing' | 'deploy' | 'waiting' | 'finished';

/**
 * Seat 0 at moments of real three-player games (`marchwall-views.json`, made by the engine:
 * `DUMP_VIEWS=1 cargo test -p game_marchwall --test sim design_views`).
 */
export async function marchwallRoom(state: MarchwallState): Promise<RoomState> {
	const views = (await import('./marchwall-views.json')).default as unknown as Record<
		MarchwallState,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	const v = views[state];
	return {
		...rs,
		room: { ...rs.room!, game: 'marchwall', seats: 3, config: { farmers: true } },
		players: rs.players.slice(0, 3),
		snapshot: {
			...rs.snapshot!,
			stage:
				state === 'finished'
					? { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false }
					: { kind: 'playing' },
			activity: state === 'finished' ? 'done' : 'playing',
			waitingOn: v.waitingOn,
			public: v.public,
			private: v.private,
			legal: v.legal
		}
	};
}

export type TaproomState = 'draft' | 'plan' | 'serve' | 'waiting' | 'finished';

/**
 * Seat 0 at moments of real three-player games (`taproom-views.json`, made by the engine:
 * `DUMP_VIEWS=1 cargo test -p game_taproom --test sim design_views`).
 */
export async function taproomRoom(state: TaproomState): Promise<RoomState> {
	const views = (await import('./taproom-views.json')).default as unknown as Record<
		TaproomState,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	const v = views[state];
	return {
		...rs,
		room: { ...rs.room!, game: 'taproom', seats: 3, config: {} },
		players: rs.players.slice(0, 3),
		snapshot: {
			...rs.snapshot!,
			stage:
				state === 'finished'
					? { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false }
					: { kind: 'playing' },
			activity: state === 'finished' ? 'done' : 'playing',
			waitingOn: v.waitingOn,
			public: v.public,
			private: v.private,
			legal: v.legal
		}
	};
}

export type BriarwoodState =
	| 'pick'
	| 'keep'
	| 'marquise'
	| 'timber'
	| 'edict'
	| 'eyrie'
	| 'ambush'
	| 'losses'
	| 'discard'
	| 'finished'
	| 'alliance'
	| 'uprising'
	| 'raids'
	| 'outcry'
	| 'purge'
	| 'finished3'
	| 'character'
	| 'forest'
	| 'vagabond'
	| 'refresh'
	| 'damage'
	| 'finished4'
	/** The Underworld Expansion, five players on the Lake. */
	| 'duchy'
	| 'corvid'
	/** `vagabond` at a table of long names. */
	| 'long'
	/** `vagabond`'s pieces shown on the other painted maps (a look, not a played game). */
	| 'mountain'
	| 'frost';

const LONG_NAMES = [
	'Maximiliana-Rose',
	'Bartholomew III',
	'Wilhelmina Ostrowski',
	'Theodorakopoulos'
];

/**
 * A moment of the four-player game, then the same with something just happened, so the table
 * plays it: a battle with its losses, points and cards on the move, or an uprising.
 */
export async function briarwoodBeat(
	kind: 'battle' | 'uprising'
): Promise<{ before: RoomState; after: RoomState }> {
	const before = await briarwoodRoom('vagabond');
	const pub = before.snapshot!.public as { logged: number; events: unknown[] };
	const news =
		kind === 'battle'
			? [
					{ type: 'moved', seat: 0, from: 10, to: 11, count: 3 },
					{ type: 'battle', glade: 11, attacker: 0, defender: 1 },
					{ type: 'rolled', dice: [3, 2], attacker: 2, defender: 2 },
					{
						type: 'removed',
						glade: 11,
						faction: 'eyrie',
						warriors: 1,
						buildings: ['eyrie'],
						tokens: []
					},
					{
						type: 'removed',
						glade: 11,
						faction: 'marquise',
						warriors: 2,
						buildings: [],
						tokens: []
					},
					{ type: 'scored', seat: 0, points: 1 },
					{ type: 'drew', seat: 3, count: 2 },
					{ type: 'robbed', thief: 2, victim: 1 }
				]
			: [
					{ type: 'uprising', seat: 3, glade: 5 },
					{
						type: 'removed',
						glade: 5,
						faction: 'marquise',
						warriors: 1,
						buildings: [],
						tokens: []
					},
					{ type: 'placed', seat: 3, glade: 5, building: 'den', token: null, warriors: 0 },
					{ type: 'scored', seat: 3, points: 2 },
					{ type: 'supporter', seat: 3 }
				];
	const after: RoomState = {
		...before,
		snapshot: {
			...before.snapshot!,
			public: { ...pub, logged: pub.logged + news.length, events: [...pub.events, ...news] }
		}
	};
	return { before, after };
}

/**
 * Real moments of seeded two- to four-player games, each seen by the seat the table waits on
 * (`briarwood-views.json`, made by the engine: `DUMP_VIEWS=1 cargo test -p game_briarwood --test
 * sim design_views`).
 */
export async function briarwoodRoom(state: BriarwoodState): Promise<RoomState> {
	const views = (await import('./briarwood-views.json')).default as unknown as Record<
		BriarwoodState,
		{ me: number; public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	const long = state === 'long';
	const onMap = state === 'mountain' || state === 'frost';
	const base = views[long || onMap ? 'vagabond' : state];
	const v = onMap
		? {
				...base,
				public: {
					...(base.public as object),
					board: state,
					// the Mountain's paths start closed (UW12.2)
					closed: state === 'mountain' ? BOARDS.mountain.closed : []
				}
			}
		: base;
	const done = state.startsWith('finished');
	const pub = v.public as { board: string; seats: number; duchy: unknown; corvid: unknown };
	return {
		...rs,
		seat: v.me,
		room: {
			...rs.room!,
			game: 'briarwood',
			seats: pub.seats,
			config: {
				board: pub.board,
				advanced: state === 'keep',
				underworld: !!(pub.duchy || pub.corvid)
			}
		},
		players: rs.players
			.slice(0, pub.seats)
			.map((p, i) => (long ? { ...p, name: LONG_NAMES[i] } : p)),
		hostSeat: 1,
		snapshot: {
			...rs.snapshot!,
			me: v.me,
			stage: done
				? { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false }
				: { kind: 'playing' },
			activity: done ? 'done' : 'playing',
			waitingOn: v.waitingOn,
			public: v.public,
			private: v.private,
			legal: v.legal
		}
	};
}

export type DriftwakeState =
	| 'planning'
	| 'stayAtBase'
	| 'negotiate'
	| 'invited'
	| 'execute'
	| 'ally'
	| 'peek'
	| 'rewards'
	| 'refit'
	| 'buying'
	| 'objectives'
	| 'over'
	| 'duel'
	| 'duelOver'
	| 'solo'
	| 'soloOver'
	| 'five'
	/** `five` at a table of long names. */
	| 'long';

/**
 * Real moments of seeded one- to five-player games, each seen by the seat the table waits on
 * (`driftwake-views.json`, made by the engine: `DUMP_VIEWS=1 cargo test -p game_driftwake --test
 * sim design_views`).
 */
export async function driftwakeRoom(state: DriftwakeState): Promise<RoomState> {
	const views = (await import('./driftwake-views.json')).default as unknown as Record<
		Exclude<DriftwakeState, 'long'>,
		{ me: number; public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	const long = state === 'long';
	const v = views[long ? 'five' : state];
	const done = state.endsWith('Over') || state === 'over';
	const pub = v.public as { seats: number };
	// "You" sits wherever the view's seat is; the others keep their names around it.
	const others = long ? [...LONG_NAMES, 'Aurelio Montenegro'] : ['Ada', 'Basil', 'Cleo', 'Dara'];
	const names = Array.from({ length: pub.seats }, (_, s) =>
		s === v.me ? (long ? 'Maximiliano' : 'You') : others[s < v.me ? s : s - 1]
	);
	return {
		...rs,
		seat: v.me,
		room: { ...rs.room!, game: 'driftwake', seats: pub.seats, config: { noBigContracts: false } },
		players: names.map((name, seat) => ({ seat, name, online: true, bot: false, token: '' })),
		hostSeat: 0,
		snapshot: {
			...rs.snapshot!,
			me: v.me,
			stage: done
				? { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false }
				: { kind: 'playing' },
			activity: done ? 'done' : 'playing',
			waitingOn: v.waitingOn,
			public: v.public,
			private: v.private,
			legal: v.legal
		}
	};
}

/**
 * A real Driftwake moment played as a beat: the same view a few events earlier, then as it is, so
 * the table plays the dice (`roll`, the floor of a four-player contract) or a contract's result (`result`,
 * its rewards step).
 */
export async function driftwakeBeat(
	kind: 'roll' | 'result' | 'buy'
): Promise<{ before: RoomState; after: RoomState }> {
	if (kind === 'buy') {
		// the buying step, then the first ship part of the Armory bought and installed
		const before = await driftwakeRoom('buying');
		const pub = before.snapshot!.public as {
			seq: number;
			events: object[];
			missionLeader: number;
			armory: (number | null)[];
		};
		const shipPart = pub.armory.find((m) => m !== null)!;
		const events = [
			...pub.events,
			{ type: 'bought', seat: pub.missionLeader, shipPart, crew: null },
			{ type: 'installed', seat: pub.missionLeader, shipPart }
		];
		const after: RoomState = {
			...before,
			snapshot: { ...before.snapshot!, public: { ...pub, seq: pub.seq + 2, events } }
		};
		return { before, after };
	}
	const after = await driftwakeRoom(kind === 'roll' ? 'execute' : 'rewards');
	const pub = after.snapshot!.public as { seq: number; events: { type: string }[] };
	const at = pub.events.findLastIndex((e) => e.type === (kind === 'roll' ? 'rolled' : 'done'));
	const before: RoomState = {
		...after,
		snapshot: {
			...after.snapshot!,
			public: { ...pub, seq: pub.seq - (pub.events.length - Math.max(0, at)) }
		}
	};
	return { before, after };
}

/** Dustreach before and after the others' stores and scores changed, for the kept updates. */
export async function dustreachNews(): Promise<{ before: RoomState; after: RoomState }> {
	const before = await dustreachRoom('main');
	const pub = before.snapshot!.public as {
		seq: number;
		scores: number[];
		players: { stock: number[] }[];
	};
	const after: RoomState = {
		...before,
		snapshot: {
			...before.snapshot!,
			public: {
				...pub,
				seq: pub.seq + 1,
				scores: pub.scores.map((n, s) => (s === 1 ? n + 1 : n)),
				players: pub.players.map((p, s) =>
					s === 1 ? { ...p, stock: p.stock.map((n, g) => (g < 2 ? n + 2 : n)) } : p
				)
			}
		}
	};
	return { before, after };
}

/** Hearts before and after a trick with the queen in it, for the kept updates. */
export function heartsNews(): { before: RoomState; after: RoomState } {
	const before = heartsRoom('playing');
	const pub = before.snapshot!.public as { handPoints: number[] };
	const after: RoomState = {
		...before,
		snapshot: { ...before.snapshot!, public: { ...pub, handPoints: [0, 15, 0, 2] } }
	};
	return { before, after };
}
