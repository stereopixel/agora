import type { PublicProfile } from '#lib/profile/profile.svelte.js';
import type { HistoryEntry } from '#lib/profile/history.js';
/**
 * Made-up tables for the design prototype (`/design`): each screen in each state it can be in,
 * without a network or an engine. Only the prototype imports this.
 */
import type { Me } from '#lib/account/api.js';
import { games, type GameId, type Snapshot, type Stage } from '#lib/engine/index.js';
import type { NetReport } from '#lib/net/diagnose.js';
import type { RoomState } from '#lib/protocol/room.js';
import type { Bundle } from '#lib/screens/shop/CoinBundles.svelte';
import { ITEMS } from '#lib/skins/catalog.js';
import { resolveLooks, type Skins } from '#lib/skins/resolve.js';
import { BOARDS } from '#lib/games/briarwood/data.js';
import type { HomeGame } from '#lib/screens/Home.svelte';
import type { LobbySeat } from '#lib/screens/Lobby.svelte';

export const SHELF: HomeGame[] = games();

export const NAMES = ['You', 'Ada', 'Basil', 'Cleo'];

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
 * A year's end, for `/design`: the building view with seven shops still sealed plans and without
 * the year's income, then as it is, so the table tells the story: the shops land player by
 * player, then each business pays.
 */
export async function quaysidePayout(): Promise<{ before: RoomState; after: RoomState }> {
	const after = await quaysideRoom('building');
	const pub = after.snapshot!.public as {
		history: number[][];
		lots: { owner: number | null; shop: number | null }[];
		businesses: { lots: number[] }[];
	};
	// the year before: these shops still sealed plans, and this year's income not yet paid
	const sealed = new Set([64, 40, 45, 73, 31, 62, 66]);
	const before: RoomState = {
		...after,
		snapshot: {
			...after.snapshot!,
			public: {
				...pub,
				history: pub.history.slice(0, -1),
				lots: pub.lots.map((l, i) => (sealed.has(i) ? { ...l, shop: null } : l)),
				businesses: pub.businesses
					.map((b) => ({ ...b, lots: b.lots.filter((l) => !sealed.has(l)) }))
					.filter((b) => b.lots.length)
			}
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
		players: NAMES.map((name, seat) => {
			const p = PROFILES[seat];
			const bot = seat === 2;
			return {
				seat,
				name: seat === 0 ? 'Rita' : name,
				online: true,
				bot,
				token: '',
				...(p && !bot
					? { profile: { avatar: p.avatar, title: p.title, motto: p.motto, pins: p.pins } }
					: {})
			};
		}),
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
	| 'ashMaxGuards'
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
		Exclude<EmberholmState, 'open' | 'taking' | 'ashCity' | 'ashMaxGuards' | 'ashHeld' | 'ashLost'>,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	let v =
		views[
			state === 'open'
				? 'main'
				: state === 'taking'
					? 'offer'
					: state === 'ashCity' || state === 'ashMaxGuards'
						? 'ashMain'
						: state === 'ashHeld' || state === 'ashLost'
							? 'ashNear'
							: state
		];
	const pub = v.public as { offers: unknown[]; current: number };
	if (state === 'ashMaxGuards') {
		// Showcase: all 6 guards (2 Militia, 2 Veterans, 2 Champions) + 4 progress cards in hand.
		const fullPub = v.public as {
			buildings: (unknown | null)[];
			ashfleet?: {
				guards: (unknown | null)[];
				players: { strength: number }[];
			};
		};
		const fullPriv = v.private as {
			ashfleet?: { held: { card: number; kind: string | null }[] };
		};
		if (fullPub.ashfleet) {
			const guards = [...fullPub.ashfleet.guards];
			const free: number[] = [];
			for (let c = 0; c < guards.length && free.length < 6; c++) {
				if (guards[c] == null && fullPub.buildings[c] == null) free.push(c);
			}
			const sample = [
				{ owner: 0, rank: 1, active: true, acted: false },
				{ owner: 0, rank: 1, active: false, acted: false },
				{ owner: 0, rank: 2, active: true, acted: false },
				{ owner: 0, rank: 2, active: false, acted: false },
				{ owner: 0, rank: 3, active: true, acted: false },
				{ owner: 0, rank: 3, active: false, acted: false }
			];
			free.forEach((c, i) => (guards[c] = sample[i]));
			const players = fullPub.ashfleet.players.map((p, i) => (i === 0 ? { ...p, strength: 6 } : p));
			const held = [
				{ card: 901, kind: 'wharf' },
				{ card: 902, kind: 'envoy' },
				{ card: 903, kind: 'augury' },
				{ card: 904, kind: 'mason' }
			];
			v = {
				...v,
				public: { ...fullPub, ashfleet: { ...fullPub.ashfleet, guards, players } },
				private: { ...fullPriv, ashfleet: { ...fullPriv.ashfleet, held } }
			};
		}
	}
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
			? LARGE_NAMES.map((name, seat) => {
					const p = PROFILES[seat % PROFILES.length];
					return {
						seat,
						name,
						online: true,
						bot: false,
						token: '',
						...(p?.avatar
							? { profile: { avatar: p.avatar, title: p.title, motto: p.motto, pins: p.pins } }
							: {})
					};
				})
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
	items: ['marchwall-lowpoly'],
	coins: 640,
	orders: [
		{
			id: 'o1',
			item: 'marchwall-lowpoly',
			status: 'paid',
			amount: 399,
			currency: 'eur',
			paidAt: '2026-11-20T10:00:00Z'
		},
		{
			id: 'o0',
			item: 'marchwall-steampunk',
			status: 'refunded',
			amount: 899,
			currency: 'eur',
			paidAt: '2026-10-28T09:15:00Z'
		}
	]
};

/** Every paid skin and pack, priced in coins like `server/store-prices.json`. */
export const COIN_PRICES: Record<string, number> = Object.fromEntries(
	ITEMS.map((item) => [item, item === 'marchwall-steampunk' ? 900 : 400])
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
	'look-quayside': {
		game: 'quayside',
		skins: resolveLooks('quayside', 4, [['quayside-storybook']], [])
	},
	'look-sandstone': {
		game: 'marchwall',
		skins: resolveLooks('marchwall', 3, [['marchwall-lowpoly']], [owned('marchwall-lowpoly')])
	},
	'look-shallows': {
		game: 'emberholm',
		skins: resolveLooks('emberholm', 4, [['emberholm-storybook']], [])
	}
};

/** Made-up players' profiles, seat by seat (Basil is a bot). */
export const PROFILES: PublicProfile[] = [
	{
		name: 'Rita',
		avatar: '0.1.5.1.1',
		title: 'Harbour Baron',
		motto: 'Every lot has a price',
		pins: ['quayside.win', 'quayside.dealer']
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
		players: names.map((name, seat) => {
			const p = PROFILES[seat % PROFILES.length];
			const bot = seat === 2;
			return {
				seat,
				name,
				online: true,
				bot,
				token: '',
				...(p?.avatar && !bot
					? { profile: { avatar: p.avatar, title: p.title, motto: p.motto, pins: p.pins } }
					: {})
			};
		}),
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
