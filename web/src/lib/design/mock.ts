import type { PublicView as MarchwallView } from '#lib/engine/marchwall.js';
import type { PublicView as HedgerowView } from '#lib/engine/hedgerow.js';
import type {
	Event as EhEvent,
	PrivateView as EhPrivate,
	PublicView as EhPublic
} from '#lib/engine/emberholm.js';
import type { Event as DwEvent, PublicView as DwPublic } from '#lib/engine/driftwake.js';
import type { PublicProfile } from '#lib/profile/profile.svelte.js';
import type { HistoryEntry } from '#lib/profile/history.js';
/**
 * Made-up tables for the design prototype (`/design`): each screen in each state it can be in,
 * without a network or an engine. Only the prototype imports this.
 */
import type { Me } from '#lib/account/api.js';
import { games, type GameId, type Snapshot } from '#lib/engine/index.js';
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
		awaiting: null,
		paused: false,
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
	| 'rich'
	| 'taking'
	| 'large'
	| 'second'
	| 'ashMain'
	| 'ashMaxGuards'
	| 'ashRoll'
	| 'rich'
	| 'ashAway'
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
/** A free corner to settle and your own settlements to raise, for the `rich` sample. */
function richSpots(v: { public: unknown }) {
	const { buildings } = v.public as { buildings: ({ owner: number; city: boolean } | null)[] };
	return {
		settlementCorners: [buildings.findIndex((b, c) => c > 20 && !b)],
		cityCorners: buildings.flatMap((b, c) => (b?.owner === 0 && !b.city ? [c] : []))
	};
}

export async function emberholmRoom(state: EmberholmState): Promise<RoomState> {
	const views = (await import('./emberholm-views.json')).default as unknown as Record<
		Exclude<
			EmberholmState,
			'open' | 'taking' | 'ashCity' | 'ashMaxGuards' | 'ashRoll' | 'ashAway' | 'ashHeld' | 'ashLost'
		>,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	let v =
		views[
			state === 'open' || state === 'rich'
				? 'main'
				: state === 'taking'
					? 'offer'
					: state === 'ashCity' ||
						  state === 'ashMaxGuards' ||
						  state === 'ashRoll' ||
						  state === 'ashAway'
						? 'ashMain'
						: state === 'ashHeld' || state === 'ashLost'
							? 'ashNear'
							: state
		];
	const pub = v.public as { offers: unknown[]; current: number };
	if (state === 'ashMaxGuards' || state === 'ashRoll' || state === 'ashAway') {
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
			// your roll to make with both hands over their limits; and another player's turn, when your
			// guards can do nothing but can still be looked at
			if (state === 'ashRoll')
				v = {
					...v,
					public: { ...(v.public as object), phase: 'roll' },
					private: {
						...(v.private as object),
						counts: [3, 2, 1, 2, 1, 0, 1, 0],
						ashfleet: { ...fullPriv.ashfleet, held: [...held, { card: 905, kind: 'hoard' }] }
					},
					legal: [{ type: 'roll' }]
				};
			if (state === 'ashAway')
				v = { ...v, public: { ...(v.public as object), current: 1 }, legal: [], waitingOn: [1] };
		}
	}
	// rich enough for every kind of build: each mark in its own colour
	if (state === 'rich')
		v = { ...v, private: { ...(v.private as object), counts: [3, 3, 2, 3, 4], ...richSpots(v) } };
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
 * Something happening, for `/design`: the table (`main`) just before and just after, so the story
 * plays. `produce`: your roll pays everyone; `news`: a purchase and a bank trade follow in the
 * same update; `theft`: a 7 by another player, the robber moves and a card is stolen from you;
 * `turn`: another player's cards change hands (a trade with you, a knight). Made-up events.
 */
export async function emberholmHappens(
	what: 'produce' | 'news' | 'theft' | 'turn'
): Promise<{ before: RoomState; after: RoomState }> {
	let before = await emberholmRoom('main');
	const { MAPS } = await import('#lib/engine/emberholm.js');
	const { transfersOf } = await import('#lib/games/emberholm/flow.js');
	const pub = before.snapshot!.public as EhPublic;
	const priv = before.snapshot!.private as EhPrivate;
	const one = (good: number, n = 1) => [0, 1, 2, 3, 4, 5, 6, 7].map((g) => (g === good ? n : 0));
	const other = (priv.seat + 1) % pub.seats;
	if (what === 'theft' || what === 'turn')
		before = {
			...before,
			snapshot: {
				...before.snapshot!,
				public: { ...pub, current: other },
				legal: [],
				waitingOn: [other]
			}
		};
	const events: EhEvent[] = [];
	let robber = pub.robber;
	if (what === 'produce' || what === 'news') {
		// every building beside a hex that shows the roll is paid, as the rules would
		const good: Record<string, number> = {
			forest: 0,
			hills: 1,
			pasture: 2,
			fields: 3,
			mountain: 4
		};
		const best = [...new Set(pub.tokens.filter((t): t is number => t !== null))]
			.map((t) => ({ t, from: paid(t) }))
			.sort((a, b) => b.from.length - a.from.length)[0];
		function paid(token: number) {
			return pub.buildings.flatMap((b, c) =>
				b
					? MAPS.standard.corners[c].hexes.flatMap((hex) =>
							pub.tokens[hex] === token && hex !== pub.robber
								? [{ hex, seat: b.owner, counts: one(good[pub.terrain[hex]], b.city ? 2 : 1) }]
								: []
						)
					: []
			);
		}
		const low = Math.max(1, best.t - 6);
		events.push(
			{ type: 'rolled', seat: pub.current, dice: [low, best.t - low] },
			{ type: 'produced', gains: best.from.map((y) => [y.seat, y.counts]), from: best.from }
		);
		if (what === 'news')
			events.push(
				{ type: 'bought', seat: 1 },
				{ type: 'banked', seat: 2, gave: one(0, 4), got: 3 }
			);
	} else if (what === 'theft') {
		const mine = pub.buildings.findIndex((b) => b?.owner === priv.seat);
		robber = MAPS.standard.corners[mine].hexes.find((h) => h !== pub.robber) ?? 0;
		events.push(
			{ type: 'rolled', seat: other, dice: [3, 4] },
			{ type: 'robber', seat: other, hex: robber },
			{ type: 'took', seat: other, from: priv.seat, got: true }
		);
	} else {
		const give = priv.counts.findIndex((n) => n > 0);
		events.push(
			{ type: 'played', seat: other, dev: 'knight' },
			{ type: 'traded', from: other, to: priv.seat, gave: one(4, 2), got: one(Math.max(0, give)) },
			{ type: 'bought', seat: other }
		);
	}
	const players = pub.players.map((p) => ({ ...p }));
	const counts = [...priv.counts];
	const stolen = priv.counts.findIndex((n) => n > 0);
	for (const e of events)
		for (const t of transfersOf(e, { before: [], after: [], named: Math.max(0, stolen) }))
			for (const part of t.parts) {
				const field = 'card' in part ? 'devs' : 'cards';
				if (t.from !== null) players[t.from][field] -= part.n;
				if (t.to !== null) players[t.to][field] += part.n;
				if ('good' in part && t.to === priv.seat) counts[part.good] += part.n;
				if ('good' in part && t.from === priv.seat) counts[part.good] -= part.n;
			}
	const rolled = events.find((e) => e.type === 'rolled');
	const now: EhPublic = {
		...(before.snapshot!.public as EhPublic),
		players: players.map((p) => ({ ...p, cards: Math.max(0, p.cards) })),
		robber,
		...(rolled?.type === 'rolled' && { dice: rolled.dice, turn: pub.turn + 1 }),
		seq: pub.seq + events.length,
		events: [...pub.events, ...events].slice(-80)
	};
	return {
		before,
		after: {
			...before,
			snapshot: { ...before.snapshot!, public: now, private: { ...priv, counts } }
		}
	};
}

/**
 * The fleet landing, for `/design`: the table just before it (`ashNear`, guards up) and just after,
 * with the landing's events, so the table tells them (`LandingOverlay`, `StoryMarks`). `ashHeld`: the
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
		dice: [number, number] | null;
		buildings: ({ owner: number; city: boolean } | null)[];
		ashfleet: {
			fleet: number;
			fleetSteps: number;
			guards: ({ active: boolean; owner: number; rank: number } | null)[];
			island: number;
			fleetStrength: number;
			players: { strength: number }[];
		};
	};
	const pub = before.snapshot!.public as Pub;
	const held = state === 'ashHeld';
	const strength = held ? [2, 0, 0, 1] : [1, 0, 0, 0];
	const island = strength.reduce((a, b) => a + b, 0);
	const cities = pub.buildings.flatMap((b, c) => (b?.city ? [{ c, owner: b.owner }] : []));
	const was: Pub = {
		...pub,
		ashfleet: {
			...pub.ashfleet,
			fleet: pub.ashfleet.fleetSteps - 1,
			fleetStrength: cities.length,
			island,
			// who stands on the board is who the strengths count
			guards: pub.ashfleet.guards.map((g) =>
				g ? { ...g, active: strength[g.owner] > 0, rank: strength[g.owner] || g.rank } : g
			),
			players: pub.ashfleet.players.map((p, i) => ({ ...p, strength: strength[i] }))
		}
	};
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
		dice: [2, 4],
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

/**
 * Pieces going up, for `/design`: a rival's turn told by the story. `build`: a road, a settlement,
 * then a city. `ashGrow`: a city track up a level, a metropolis, a guard raised and one moved.
 * Made up on a real view: the spots are free ones, not checked against the rules.
 */
export async function emberholmBuilds(
	what: 'build' | 'ashGrow'
): Promise<{ before: RoomState; after: RoomState }> {
	const from = await emberholmRoom(what === 'build' ? 'main' : 'ashMain');
	const pub = from.snapshot!.public as EhPublic;
	const priv = from.snapshot!.private as EhPrivate;
	const { MAPS, mapOf } = await import('#lib/engine/emberholm.js');
	const map = MAPS[mapOf(pub)];
	const other = (priv.seat + 1) % pub.seats;
	const ash = pub.ashfleet;
	const inland = map.corners
		.filter((c) => c.hexes.length === 3 && !pub.buildings[c.index] && !ash?.guards[c.index])
		.map((c) => c.index);
	const buildings = [...pub.buildings];
	const roads = [...pub.roads];
	let events: EhEvent[];
	let ashfleet = ash;
	if (what === 'build') {
		const side = roads.findIndex((r, i) => r === null && i > 20);
		const city = buildings.findIndex((b) => b?.owner === other && !b.city);
		roads[side] = other;
		buildings[inland[0]] = { owner: other, city: false };
		buildings[city] = { owner: other, city: true };
		events = [
			{ type: 'built', seat: other, piece: 'road', at: side },
			{ type: 'banked', seat: other, gave: [4, 0, 0, 0, 0, 0, 0, 0], got: 3 },
			{ type: 'built', seat: other, piece: 'settlement', at: inland[0] },
			{ type: 'bought', seat: other },
			{ type: 'built', seat: other, piece: 'city', at: city }
		];
	} else {
		const at = buildings.findIndex((b) => b?.owner === other);
		buildings[at] = { owner: other, city: true };
		const guards = [...ash!.guards];
		const guard = { owner: other, rank: 1, active: true };
		guards[inland[1]] = { ...guard, active: false };
		guards[inland[2]] = guard;
		const levels = [...ash!.players[other].levels] as [number, number, number];
		levels[0] = 4;
		ashfleet = {
			...ash!,
			guards,
			metropolises: [at, ash!.metropolises[1], ash!.metropolises[2]],
			players: ash!.players.map((p, s) => (s === other ? { ...p, levels } : p))
		};
		events = [
			{ type: 'ash', event: { type: 'improved', seat: other, track: 'trade', level: 4 } },
			{ type: 'ash', event: { type: 'metropolis', seat: other, track: 'trade', at } },
			{ type: 'ash', event: { type: 'raised', seat: other, at: inland[1] } },
			{ type: 'ash', event: { type: 'moved', seat: other, from: inland[3], to: inland[2] } }
		] as EhEvent[];
	}
	const turn = { legal: [], waitingOn: [other] };
	const was = { ...pub, current: other };
	if (what === 'ashGrow') {
		const guards = [...ash!.guards];
		guards[inland[3]] = { owner: other, rank: 1, active: true };
		was.buildings = buildings;
		was.ashfleet = { ...ash!, guards };
	}
	const now = {
		...was,
		buildings,
		roads,
		ashfleet,
		seq: pub.seq + events.length,
		events: [...pub.events, ...events].slice(-80)
	};
	const at = (p: unknown): RoomState => ({
		...from,
		snapshot: { ...from.snapshot!, public: p, ...turn }
	});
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
 * Seat 0 at moments of real games, three players (`four`: four) (`marchwall-views.json`, made by the engine:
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

/** Marchwall as the last tile was laid, before the final count (R10): `mw-ending` counts from it. */
export function beforeLastCount(rs: RoomState): RoomState {
	const now = rs.snapshot!.public as MarchwallView;
	const laid = now.events.filter(
		(e) => !(e.kind === 'finished' || (e.kind === 'scored' && e.last))
	);
	return {
		...rs,
		snapshot: {
			...rs.snapshot!,
			stage: { kind: 'playing' },
			activity: 'playing',
			public: {
				...now,
				phase: 'placing',
				outcome: null,
				events: laid,
				seq: now.seq - (now.events.length - laid.length),
				scores: now.tally?.turns.at(-2) ?? now.scores
			}
		}
	};
}

export type TaproomState =
	| 'bonus'
	| 'draw'
	| 'draft'
	| 'plan'
	| 'four'
	| 'serve'
	| 'spend'
	| 'denied'
	| 'waiting'
	| 'free'
	| 'finished';

/**
 * Seat 0 at moments of real games, three players (`four`: four) (`taproom-views.json`, made by the engine:
 * `DUMP_VIEWS=1 cargo test -p game_taproom --test sim design_views`).
 */
export async function taproomRoom(state: TaproomState): Promise<RoomState> {
	const views = (await import('./taproom-views.json')).default as unknown as Record<
		TaproomState,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	const v = views[state];
	const seats = (v.public as { players: unknown[] }).players.length;
	return {
		...rs,
		room: { ...rs.room!, game: 'taproom', seats, config: {} },
		players: rs.players.slice(0, seats),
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

export type MainlineState =
	| 'first'
	| 'opening'
	| 'turn'
	| 'second'
	| 'tunnel'
	| 'tunnelStuck'
	| 'tickets'
	| 'waiting'
	| 'last'
	| 'five'
	| 'finished';

/** Seat 0 at moments of real games (`mainline-views.json`, made by the engine:
 * `DUMP_VIEWS=1 cargo test -p game_mainline --test sim design_views`). */
export async function mainlineRoom(state: MainlineState): Promise<RoomState> {
	const views = (await import('./mainline-views.json')).default as unknown as Record<
		MainlineState,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	const v = views[state];
	const seats = (v.public as { players: unknown[] }).players.length;
	const extra = { ...rs.players[1], seat: 4, name: 'Dora' };
	const done = state === 'finished';
	return {
		...rs,
		room: { ...rs.room!, game: 'mainline', seats, config: {} },
		players: [...rs.players, extra].slice(0, seats),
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

export type ColossiState =
	| 'sides'
	| 'first'
	| 'lastPick'
	| 'war'
	| 'ways'
	| 'three'
	| 'sevenEarly'
	| 'seven'
	| 'chosen'
	| 'finished'
	| 'finishedSeven';

const LONG_TABLE = ['Dora', 'Emilia', 'Fitzgerald', 'Gus'];

/** Seat 0 at moments of real games (`colossi-views.json`, made by the engine:
 * `DUMP_VIEWS=1 cargo test -p game_colossi --test web`). `chosen`: you have picked, others haven't. */
export async function colossiRoom(state: ColossiState): Promise<RoomState> {
	const views = (await import('./colossi-views.json')).default as unknown as Record<
		string,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	const v = views[state === 'chosen' ? 'ways' : state];
	const seats = (v.public as { cities: unknown[] }).cities.length;
	const more = LONG_TABLE.map((name, i) => ({
		...rs.players[1],
		seat: rs.players.length + i,
		name
	}));
	const done = state.startsWith('finished');
	return {
		...rs,
		room: { ...rs.room!, game: 'colossi', seats, config: { sides: 'dealt' } },
		players: [...rs.players, ...more].slice(0, seats),
		snapshot: {
			...rs.snapshot!,
			stage: done
				? { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false }
				: { kind: 'playing' },
			activity: done ? 'done' : 'playing',
			waitingOn: state === 'chosen' ? [2, 3] : v.waitingOn,
			public: v.public,
			private: v.private,
			legal: state === 'chosen' ? [] : v.legal
		}
	};
}

/** `rs` with its last pick still to be told, so the design page can play its story. */
export async function beforeTelling(rs: RoomState): Promise<RoomState> {
	const { beforeLastPick } = await import('#lib/games/colossi/before.js');
	return {
		...rs,
		snapshot: {
			...rs.snapshot!,
			stage: { kind: 'playing' },
			activity: 'playing',
			legal: [],
			public: beforeLastPick(rs.snapshot!.public as Parameters<typeof beforeLastPick>[0])
		}
	};
}

export type HedgerowState =
	| 'keep'
	| 'opening'
	| 'turn'
	| 'late'
	| 'bigHand'
	| 'dice'
	| 'alike'
	| 'lay'
	| 'draw'
	| 'extra'
	| 'swap'
	| 'confirm'
	| 'any'
	| 'copy'
	| 'more'
	| 'study'
	| 'deal'
	| 'drop'
	| 'waiting'
	| 'five'
	| 'alone'
	| 'finished'
	| 'aloneFinished';

/** Seat 0 at moments of real games (`hedgerow-views.json`, made by the engine:
 * `DUMP_VIEWS=1 cargo test -p game_hedgerow --test sim design_views`). */
export async function hedgerowRoom(state: HedgerowState): Promise<RoomState> {
	const views = (await import('./hedgerow-views.json')).default as unknown as Record<
		HedgerowState,
		{ public: unknown; private: unknown; legal: unknown[]; waitingOn: number[] }
	>;
	const rs = await quaysideRoom('trading');
	const v = views[state];
	const seats = (v.public as { players: unknown[] }).players.length;
	const extra = { ...rs.players[1], seat: 4, name: 'Dora' };
	const done = state === 'finished' || state === 'aloneFinished';
	return {
		...rs,
		room: { ...rs.room!, game: 'hedgerow', seats, config: {} },
		players: [...rs.players, extra].slice(0, seats),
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

/** A Hedgerow table as its last survey is counted, so the design page can play that. */
export function afterSurvey(rs: RoomState): RoomState {
	const pub = rs.snapshot!.public as HedgerowView;
	const round = pub.surveys.findLastIndex((s) => s.points);
	const { counts, points } = pub.surveys[round];
	const event = { type: 'surveyed' as const, round, counts, points: points! };
	const next = { ...pub, events: [...pub.events, event], eventCount: pub.eventCount + 1 };
	return { ...rs, snapshot: { ...rs.snapshot!, public: next } };
}

/** The same table just before its scores are counted, so the design page can play the count. */
export const beforeScoring = (rs: RoomState): RoomState => ({
	...rs,
	snapshot: {
		...rs.snapshot!,
		stage: { kind: 'playing' },
		activity: 'playing',
		public: { ...(rs.snapshot!.public as object), phase: 'scoring', finals: [], outcome: null }
	}
});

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
	| 'parliament'
	| 'sway'
	| 'corvid'
	| 'plots'
	/** The Riverfolk Expansion, four players. */
	| 'conspire'
	| 'reveal'
	| 'rites'
	| 'company'
	| 'prices'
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
	if (kind === 'count') {
		const after = await driftwakeRoom('over');
		const snap = after.snapshot!;
		return {
			before: {
				...after,
				snapshot: {
					...snap,
					stage: { kind: 'playing' },
					activity: 'playing',
					public: { ...(snap.public as object), outcome: null, tally: null }
				}
			},
			after
		};
	}
	if (kind === 'result' || kind === 'hazard' || kind === 'failed') {
		const room = await driftwakeRoom('rewards');
		const now = room.snapshot!.public as DwPublic;
		const at = now.events.findLastIndex((e) => e.type === 'done');
		const done = now.events[at] as Extract<DwEvent, { type: 'done' }>;
		const paid = now.events.slice(at + 1).filter((e) => e.type === 'paid');
		const hits: DwEvent[] = [
			{ type: 'hazard', seat: 0, lost: 1 },
			{ type: 'hazard', seat: 3, lost: 2 }
		];
		const fresh: DwEvent[] = [
			{ ...done, success: kind !== 'failed' },
			...(kind === 'failed' ? [] : paid),
			...(kind === 'result' ? [] : hits)
		];
		const change = (seat: number, what: 'prestige' | 'credits') =>
			fresh.reduce((n, e) => {
				if (e.type === 'paid' && e.seat === seat) return n + e[what];
				return e.type === 'hazard' && e.seat === seat && what === 'prestige' ? n - e.lost : n;
			}, 0);
		const roomOf = (pub: DwPublic): RoomState => ({
			...room,
			snapshot: { ...room.snapshot!, public: pub }
		});
		// as it was: enough Prestige for the hazard to take
		const was: DwPublic = {
			...now,
			seq: now.seq - fresh.length,
			events: now.events.slice(0, at),
			players: now.players.map((p) => ({ ...p, prestige: p.prestige + 2 }))
		};
		return {
			before: roomOf(was),
			after: roomOf({
				...now,
				events: [...was.events, ...fresh],
				players: was.players.map((p, s) => ({
					...p,
					prestige: p.prestige + change(s, 'prestige'),
					credits: p.credits + change(s, 'credits')
				}))
			})
		};
	}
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
 * its rewards step). `hazard` is that contract with hazard nobody blocked, `failed` the same but lost,
 * and `count` the end of a game counted before its results.
 */
export async function driftwakeBeat(
	kind: 'roll' | 'result' | 'hazard' | 'failed' | 'buy' | 'count'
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
	const after = await driftwakeRoom('execute');
	const pub = after.snapshot!.public as { seq: number; events: { type: string }[] };
	const at = pub.events.findLastIndex((e) => e.type === 'rolled');
	const before: RoomState = {
		...after,
		snapshot: {
			...after.snapshot!,
			public: { ...pub, seq: pub.seq - (pub.events.length - Math.max(0, at)) }
		}
	};
	return { before, after };
}
