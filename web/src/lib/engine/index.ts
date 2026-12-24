/**
 * The Rust engine behind a small typed facade. Every game is its own WASM module
 * (`crates/games/<g>/wasm`, built into `./pkg/<g>/`), loaded only when a table of that game
 * opens: {@link GAMES} holds each game's metadata and a lazy loader, {@link loadGame} fetches it,
 * and {@link createEngine} wraps its `Table` class as an {@link Engine}. The session layer only
 * sees {@link Engine}. Adding a game: its wasm crate, a `./games/<g>.ts` module, one entry in
 * {@link GAMES}, and its UI in `#lib/games/registry.ts`.
 */
import { SCENARIOS, SCENARIO_NAMES, SCENARIO_RULES, type Scenario } from './tidewild.js';
import { randomBytes } from '#lib/protocol/bytes.js';

export interface BuildInfo {
	protocol: number;
	/** Core and game versions, e.g. `0.1.0+hearts@0.1.0`. Peers must match exactly. */
	engine: string;
}

export type Stage =
	| { kind: 'joining' }
	| { kind: 'playing' }
	| {
			kind: 'done';
			/** `seat N: why` when a seat stopped the game, or why the others ended it. */
			reason: string | null;
			cheaters: number[];
			/** Seats that quit or were voted out for holding up the table (they forfeit). */
			abandoned: number[];
			/** The others ended the game without a majority: nobody wins or forfeits. */
			noContest: boolean;
	  }
	| { kind: 'halted'; reason: string };

export type Activity =
	'joining' | 'shuffling' | 'revealing' | 'drawing' | 'playing' | 'done' | 'halted';

/** The leading vote to end the game because `seats` hold up the table. */
export interface StallVote {
	seats: number[];
	voted: number[];
	/** Everyone who must vote for it to pass. */
	needed: number[];
}

export interface Snapshot<Pub = unknown, Priv = unknown, Act = unknown> {
	me: number;
	stage: Stage;
	activity: Activity;
	waitingOn: number[];
	logLen: number;
	digest: string;
	/** Short names of each seat's signing key, for players to compare out loud. */
	fingerprints: (string | null)[];
	public: Pub | null;
	private: Priv | null;
	/** Only while it is this seat's move. */
	legal: Act[];
	rejections: { seat: number; reason: string }[];
	rejectionCount: number;
	/** Once the game has an outcome: the achievement ids each seat earned (same on every replica). */
	achievements: string[][];
	/** Seats whose players left and handed their seat to a bot. */
	handedOver: number[];
	stall: StallVote | null;
	/** Seats whose players the others voted off the table (bots play them once handed over). */
	kicked: number[];
	kick: KickVote | null;
}

/** The leading vote to remove a player: every person but `seat` must vote for it. */
export interface KickVote {
	seat: number;
	voted: number[];
	needed: number[];
}

export interface Receipt {
	status: 'accepted' | 'rejected' | 'dropped' | 'halted';
	reason: string | null;
}

export class RuleError extends Error {
	constructor(
		public code: string,
		message: string
	) {
		super(message);
	}
}

function rethrow(e: unknown): never {
	const message = e instanceof Error ? e.message : String(e);
	try {
		const parsed = JSON.parse(message) as { code: string; message: string };
		throw new RuleError(parsed.code, parsed.message);
	} catch (inner) {
		if (inner instanceof RuleError) throw inner;
		throw new RuleError('engine', message);
	}
}

/** One seat's replica of a table: the protocol runtime plus the game engine. */
export interface Engine {
	/** Null if the host may log this message next, else why not. */
	check(msg: Uint8Array): string | null;
	receive(msg: Uint8Array): Receipt;
	/** After replaying the log on resume: our sent-but-unlogged messages, framed. */
	restoreOutbox(framed: Uint8Array): number;
	/** What this seat owes the table now, framed. */
	poll(): Uint8Array;
	act(action: unknown): Uint8Array;
	/** Quits: the game ends for everyone and this seat forfeits. */
	abort(reason: string): Uint8Array;
	/** Votes that `seats` hold up the table. Throws RuleError if they don't. */
	stall(seats: number[]): Uint8Array;
	/** Votes to remove `seat`'s player from the table. Throws RuleError if it can't. */
	kick(seat: number): Uint8Array;
	/** Leaves, publishing this seat's secret so a bot can play it on. */
	handover(): Uint8Array;
	/** Signs a peer-to-peer note (not a log message) with this seat's key. */
	signNote(note: Uint8Array): Uint8Array;
	/** Checks a note `seat` signed (false until that seat has joined). */
	verifyNote(seat: number, note: Uint8Array, sig: Uint8Array): boolean;
	digestAt(len: number): string | null;
	/** The digest if these (framed) entries were appended next, without applying them. */
	digestWith(framed: Uint8Array): string;
	snapshot(): Snapshot;
	/**
	 * Shows the account's entitlement token (issued for this seat's key, {@link seatKey}) in its
	 * `Join`. Call before the first {@link Engine.poll}; later it does nothing.
	 */
	setBadge(token: string): void;
	/**
	 * Per seat, what its account verifiably owns (null: no badge, or one that doesn't check out
	 * against `keys`, the server keys from `/config.js`).
	 */
	badges(keys: ServerKey[]): (Badge | null)[];
	/**
	 * Names the skins this seat asks to show, in its `Join`. Call before the first
	 * {@link Engine.poll}; later it does nothing. A malformed look is sent empty.
	 */
	setLook(look: string[]): void;
	/** Per seat, the skins its `Join` asked to show (unchecked: see `skins/resolve.ts`). */
	looks(): string[][];
	/**
	 * The game's own bot move for this seat: null if the game has no bot (pick a random legal
	 * move instead), else `{ action }` with `action` null to wait.
	 */
	bot(): { action: unknown } | null;
	free(): void;
}

/** A server key peers trust for entitlement badges. */
export interface ServerKey {
	kid: string;
	/** Ed25519 public key, 64 hex characters. */
	pk: string;
}

/** What a seat's account verifiably owns. */
export interface Badge {
	items: string[];
}

/** What every peer must agree on before anyone sits down. */
export interface TableSetup {
	/** 16 random bytes, hex. */
	room: string;
	seats: number;
	config: unknown;
}

/** What every game module's `Table` class provides (`export_table!`). */
interface WasmTable {
	check(msg: Uint8Array): string | undefined;
	receive(msg: Uint8Array): string;
	restoreOutbox(framed: Uint8Array): number;
	poll(): Uint8Array;
	act(action: string): Uint8Array;
	abort(reason: string): Uint8Array;
	stall(seats: Uint8Array): Uint8Array;
	kick(seat: number): Uint8Array;
	handover(): Uint8Array;
	signNote(note: Uint8Array): Uint8Array;
	verifyNote(seat: number, note: Uint8Array, sig: Uint8Array): boolean;
	digestAt(len: number): string | undefined;
	digestWith(framed: Uint8Array): string;
	snapshot(): string;
	botAction(): string;
	setBadge(token: string): void;
	badges(keys: string): string;
	setLook(look: string): void;
	looks(): string;
	free(): void;
}

type TableClass = new (
	setup: string,
	seat: number,
	secret: Uint8Array,
	entropy: Uint8Array
) => WasmTable;

function wrap(t: WasmTable): Engine {
	return {
		check: (msg) => t.check(msg) ?? null,
		receive: (msg) => JSON.parse(t.receive(msg)) as Receipt,
		restoreOutbox: (framed) => t.restoreOutbox(framed),
		poll: () => t.poll(),
		act(action) {
			try {
				return t.act(JSON.stringify(action));
			} catch (e) {
				rethrow(e);
			}
		},
		abort: (reason) => t.abort(reason),
		stall(seats) {
			try {
				return t.stall(Uint8Array.from(seats));
			} catch (e) {
				rethrow(e);
			}
		},
		kick(seat) {
			try {
				return t.kick(seat);
			} catch (e) {
				rethrow(e);
			}
		},
		handover: () => t.handover(),
		signNote: (note) => t.signNote(note),
		verifyNote: (seat, note, sig) => t.verifyNote(seat, note, sig),
		digestAt: (len) => t.digestAt(len) ?? null,
		digestWith: (framed) => t.digestWith(framed),
		snapshot: () => JSON.parse(t.snapshot()) as Snapshot,
		bot: () => JSON.parse(t.botAction()) as { action: unknown } | null,
		setBadge: (token) => t.setBadge(token),
		badges: (keys) => JSON.parse(t.badges(JSON.stringify(keys))) as (Badge | null)[],
		setLook: (look) => t.setLook(JSON.stringify(look)),
		looks: () => JSON.parse(t.looks()) as string[][],
		free: () => t.free()
	};
}

/** What a game's `ScriptedTable` class provides (`export_table!`), for tutorials. */
interface WasmScriptedTable {
	act(seat: number, action: string): void;
	snapshot(seat: number): string;
	free(): void;
}

type ScriptedTableClass = new (setup: string, script: string) => WasmScriptedTable;

/** A deterministic, local, crypto-free game engine for scripted tutorials. */
export interface ScriptedEngine {
	act(seat: number, action: unknown): void;
	snapshot(seat: number): Snapshot;
	free(): void;
}

export interface ScriptedSetup {
	seats: number;
	config: unknown;
}

export interface ScriptedData {
	shuffles?: number[][];
	randoms?: number[];
}

function wrapScripted(t: WasmScriptedTable): ScriptedEngine {
	return {
		act(seat, action) {
			try {
				t.act(seat, JSON.stringify(action));
			} catch (e) {
				rethrow(e);
			}
		},
		snapshot(seat) {
			try {
				return JSON.parse(t.snapshot(seat)) as Snapshot;
			} catch (e) {
				rethrow(e);
			}
		},
		free: () => t.free()
	};
}

/** Picks a move for a seat without asking its player; null to wait. */
export type Autoplay = (snap: Snapshot) => unknown | null;

/** What a game's module (`./games/<g>.ts`) exports: its wasm bindings and automatic moves. */
export interface GameModule {
	/** wasm-bindgen's loader: fetches the `.wasm` next to the JS. */
	init(): Promise<unknown>;
	initSync(opts: { module: BufferSource }): unknown;
	buildInfo(): string;
	/** The signing key (hex) a seat's 32-byte secret makes (every module has the same one). */
	seatKey(secret: Uint8Array): string;
	Table: TableClass;
	/** Optional scripted runner exported by `export_table!`, used by tutorials. */
	ScriptedTable?: ScriptedTableClass;
	/** Moves every client makes by itself, without asking (Hearts: "I don't hold the 2♣"). */
	auto?: Autoplay;
}

/**
 * An expansion: more rules on the same game (same id, engine and table). The host turns on any
 * set of them that works together when opening a table. Each travels as its own config key
 * (`{ ashfleet: true }`; `false`, or `null` for one with scenarios, when off). The UI names
 * every one on next to the game wherever the table shows: the host sheet, the lobby, the
 * table's header, results and history. See `docs/expansions.md`.
 */
export interface GameExpansion {
	/** Its config key (`Module::id` in the engine). */
	id: string;
	/** "Ashfleet". */
	name: string;
	/** One line under its name in the host sheet. */
	blurb: string;
	/** Table sizes it takes, if narrower than the game's. */
	seats?: [number, number];
	/** `seats` is wider than the game's: with it on, the table may grow up to its top. */
	widens?: boolean;
	/**
	 * Its scenarios, if it has them: the config's value is then the chosen one's id (the first
	 * is the default), not `true`.
	 */
	choices?: ExpansionChoice[];
}

/** One of an expansion's scenarios. */
export interface ExpansionChoice {
	id: string;
	name: string;
	blurb: string;
	/** Short dynamic badge (e.g. `"First to 14"`), given the currently enabled expansion ids. */
	tag?: (on: readonly string[]) => string;
	/** Other expansions it can't be played with (disabled beside them in the lobby). */
	without?: string[];
}

/** `x`'s choices that may be played with the expansions in `on` (ids). */
export function choicesWith(x: GameExpansion, on: readonly string[]): ExpansionChoice[] {
	return (x.choices ?? []).filter((c) => !c.without?.some((id) => on.includes(id)));
}

/** Rules for several expansions played together: what changes when they meet. */
export interface GameCombo {
	/** Its rules page (`/rules?expansion=<id>`). */
	id: string;
	/** The expansions it is for, in the game's order. */
	ids: string[];
	name: string;
	blurb: string;
}

/** A setting the host picks in the lobby (a key of the game's config). */
export interface GameOption {
	key: string;
	label: string;
	/** Short note shown under the control (overridden by the active choice's `hint`, if any). */
	help?: string;
	/** An expansion (id) that must be on for this option to show; off, it is left at its default. */
	needs?: string;
	/** Only show this option when the table has exactly this many seats (e.g. `1` for solo). */
	seatsOnly?: number;
	/** Numbers, or names and switches (Briarwood's board, its advanced setup). */
	choices: {
		value: OptionValue;
		label: string;
		/** Short description of this choice, shown when selected. */
		hint?: string;
		/** An expansion (id) this choice needs. */
		needs?: string;
	}[];
}

/** A game's length in words: "45–60 min". */
export function gameTime([lo, hi]: readonly [number, number]): string {
	return lo === hi ? `${lo} min` : `${lo}–${hi} min`;
}

export type OptionValue = number | string | boolean;

export interface GameInfo {
	/** The most seats a config can fill, when that is fewer than its expansions allow. */
	seatCap?: (config: Record<string, unknown>) => number;
	id: string;
	name: string;
	/** One line for the game picker and lobby. */
	blurb: string;
	/** How the game goes, in three short steps, for the landing's game details. */
	howItPlays: readonly [string, string, string];
	/** How long a game takes, roughly, in minutes (`gameTime` words it). */
	minutes: readonly [number, number];
	/** Its kind of game in a word or two, for the shelf ("Trading", "Deck-building"). */
	genre: string;
	/** How much there is to it, for the shelf's filter. */
	weight: 'light' | 'medium' | 'heavy';
	seats: [number, number];
	/** Table size the host sheet suggests, when the game takes a range. */
	defaultSeats?: number;
	defaultConfig: Record<string, unknown>;
	options: GameOption[];
	/** Its expansions, in the engine's module order (absent: the game has none). */
	expansions?: GameExpansion[];
	/** Rules for expansions together, each with its own rules page. */
	combos?: GameCombo[];
	/** "first to 100" — the config in a few words; `seats` once the table size is known. */
	describe: (config: Record<string, unknown>, seats?: number) => string;
	/** Not offered yet (its art is being painted): a link still opens it, no shelf shows it. */
	soon?: boolean;
	/** Just out: it leads the home page's shelf with a "New" stamp. */
	fresh?: boolean;
	/** Loads the game's module; only called through {@link loadGame}. */
	load: () => Promise<GameModule>;
}

const GAMES = {
	quayside: {
		id: 'quayside' as const,
		name: 'Quayside',
		blurb:
			'Claim lots along the canals, open shops of the same trade side by side and haggle over every deal. Bigger businesses pay far better.',
		howItPlays: [
			'Each year you draw new lot deeds and shop tiles.',
			'Trade freely: lots, shops and money all change hands.',
			'Join shops of one trade into bigger businesses; they pay far more.'
		],
		minutes: [45, 60],
		genre: 'Trading',
		weight: 'medium',
		seats: [3, 5],
		defaultSeats: 4,
		defaultConfig: {},
		options: [],
		describe: () => 'six years of trading',
		load: () => import('./games/quayside.js').then((m) => m.quayside)
	},
	briarwood: {
		id: 'briarwood' as const,
		name: 'Briarwood',
		blurb:
			'An asymmetric war for the woods: the Marquise de Cat, the Eyrie Dynasties, the Woodland Alliance and the Vagabond, each playing by its own rules.',
		howItPlays: [
			'Pick a faction — each has its own rules, actions and path to victory.',
			'Move warriors, build and battle across the glades in Dawn, Day and Dusk.',
			'Score points your faction’s way. First to 30 wins.'
		],
		minutes: [60, 90],
		genre: 'Asymmetric war',
		weight: 'heavy',
		seats: [2, 4],
		defaultConfig: {
			board: 'standard',
			advanced: false,
			riverfolk: false,
			underworld: false,
			mech: 'off'
		},
		expansions: [
			{
				id: 'riverfolk',
				name: 'Riverfolk',
				blurb:
					'Adds Lizard Cult, Riverfolk Company, a second Vagabond, and Mechanical Marquise. Up to 7 players.',
				seats: [2, 7],
				widens: true
			},
			{
				id: 'underworld',
				name: 'Underworld',
				blurb:
					'Adds Underground Duchy, Corvid Conspiracy, and the Lake & Mountain boards. Up to 8 players with Riverfolk.',
				seats: [2, 8],
				widens: true
			}
		],
		options: [
			{
				key: 'board',
				label: 'Map',
				choices: [
					{
						value: 'standard',
						label: 'Standard',
						hint: 'Fixed glade suits — best for a first game.'
					},
					{
						value: 'frost',
						label: 'Frost',
						hint: 'Random glade suits with a river running through the woods.'
					},
					{
						value: 'lake',
						label: 'Lake',
						hint: 'Random suits with a ferry crossing the central lake.',
						needs: 'underworld'
					},
					{
						value: 'mountain',
						label: 'Mountain',
						hint: 'Random suits with closed paths and a contested central pass.',
						needs: 'underworld'
					}
				]
			},
			{
				key: 'advanced',
				label: 'Opening hand',
				choices: [
					{ value: false, label: 'Deal 3', hint: 'Standard opening hand of 3 cards.' },
					{
						value: true,
						label: 'Draw 5, keep 3',
						hint: 'Draw 5 and return 2 for more opening control.'
					}
				]
			},
			{
				key: 'mech',
				label: 'Mechanical Marquise',
				needs: 'riverfolk',
				choices: [
					{ value: 'off', label: 'Off', hint: 'Human or standard bot factions only.' },
					{ value: 'rival', label: 'Rival', hint: 'Automated Marquise competes against everyone.' },
					{
						value: 'coop',
						label: 'Co-op',
						hint: 'Everyone teams up against the automated Marquise.'
					}
				]
			}
		],
		// One faction per seat: count the ones this config can play (the engine's `playable`).
		seatCap: (c) => {
			const rivers = isOn(c, 'riverfolk');
			const under = isOn(c, 'underworld');
			const company = rivers && !(under && c.board === 'mountain');
			const n = 4 + (rivers ? 2 : 0) + (company ? 1 : 0) + (under ? 2 : 0);
			// the machine sits in the Marquise's seat, so it adds none; a cooperative game seats five
			return Math.min(c.mech === 'coop' ? 5 : 8, n);
		},
		describe: (c) =>
			`${c.board === 'frost' ? 'frost board' : c.board === 'lake' ? 'lake board' : c.board === 'mountain' ? 'mountain board' : 'standard board'}${c.advanced ? ', draw 5 keep 3' : ''}${isOn(c, 'riverfolk') ? ', with the Riverfolk' : ''}${isOn(c, 'underworld') ? ', with the Underworld' : ''}${c.mech === 'rival' ? ', Mechanical Marquise' : c.mech === 'coop' ? ', cooperative against the machine' : ''}`,
		load: () => import('./games/briarwood.js').then((m) => m.briarwood)
	},
	driftwake: {
		id: 'driftwake' as const,
		name: 'Driftwake',
		blurb:
			'Build your starship deck, bargain with rival crews over dangerous contracts, then fly them together. Everyone shares the risk; only the terms are binding.',
		howItPlays: [
			'Upgrade your ship and hire crew to build your action deck.',
			'Pick a contract from Dispatch and negotiate shares with allies.',
			'Roll hazard dice, play cards together and race to 10 Prestige.'
		],
		minutes: [45, 75],
		genre: 'Deck-building',
		weight: 'heavy',
		// D2.6: three to five crew; two with hired hands; one alone for ten rounds (D13).
		seats: [1, 5],
		defaultSeats: 4,
		defaultConfig: { noBigContracts: false },
		options: [
			{
				key: 'noBigContracts',
				label: 'Four-dice contracts',
				seatsOnly: 1,
				help: 'Leave out the toughest 4-dice contracts for a gentler solo run.',
				choices: [
					{ value: false, label: 'Included' },
					{ value: true, label: 'Excluded' }
				]
			}
		],
		describe: (c, seats) => {
			if (seats === 1)
				return `alone for ten rounds${c.noBigContracts ? ', no four-dice contracts' : ''}`;
			if (seats === 2) return 'two captains and hired hands, first to 10';
			return 'first to 10 Prestige';
		},
		load: () => import('./games/driftwake.js').then((m) => m.driftwake)
	},
	emberholm: {
		id: 'emberholm' as const,
		name: 'Emberholm',
		blurb:
			'Settle a volcanic island: build where the terrains meet, trade what the dice bring and grow your settlements into cities.',
		howItPlays: [
			'Roll the dice: every terrain with that number pays its neighbours.',
			'Trade resources with other players or at the harbours.',
			'Build roads, settlements and cities. First to 10 points wins.'
		],
		minutes: [60, 90],
		genre: 'Hex settling',
		weight: 'medium',
		// 5–6 players play the larger island with paired turns (R1.1, R3.3).
		seats: [3, 6],
		defaultSeats: 4,
		defaultConfig: { ashfleet: false, tidewild: null },
		options: [],
		expansions: [
			{
				id: 'ashfleet',
				name: 'Ashfleet',
				blurb: 'Raiders from the sea, guards, city upgrades and progress cards. First to 13.'
			},
			{
				id: 'tidewild',
				name: 'Tidewild',
				blurb: 'Ships, new islands, ember veins and the corsair. Played as a scenario.',
				choices: SCENARIOS
			}
		],
		combos: [
			{
				id: 'ashfleet-tidewild',
				ids: ['ashfleet', 'tidewild'],
				name: 'Ashfleet + Tidewild',
				blurb: 'Both expansions at once: guards at sea, veins in the production, longer games.'
			}
		],
		describe: (c, seats) => {
			const large = !!seats && seats >= 5;
			if (typeof c.tidewild === 'string') {
				const s = SCENARIO_RULES[c.tidewild as Scenario];
				const name = SCENARIO_NAMES[c.tidewild as Scenario] ?? 'Tidewild';
				const ash = isOn(c, 'ashfleet');
				const win = ash ? s?.winWithAshfleet : s?.winPoints;
				return `${name}${ash ? ' with raiders' : ''}, first to ${win ?? '?'}${large ? ', paired turns' : ''}`;
			}
			if (isOn(c, 'ashfleet'))
				return large
					? 'larger island, paired turns, first to 13'
					: 'raiders and guards, first to 13';
			return large ? 'larger island, paired turns, first to ten' : 'first to ten points';
		},
		load: () => import('./games/emberholm.js').then((m) => m.emberholm)
	},
	marchwall: {
		id: 'marchwall' as const,
		name: 'Marchwall',
		blurb:
			'Lay landscape tiles to grow roads, towns and priories across a shared frontier, then send followers to claim them.',
		howItPlays: [
			'Draw a tile and lay it so its edges match the board.',
			'Send a follower onto a road, town, priory or field it touches.',
			'Completed roads, towns and priories score and return your followers.'
		],
		minutes: [30, 50],
		genre: 'Tile-laying',
		weight: 'light',
		seats: [2, 5],
		defaultSeats: 3,
		defaultConfig: { farmers: true },
		options: [
			{
				key: 'farmers',
				label: 'Farmers',
				help: 'Followers placed in fields score 3 pts per adjacent completed town at game end.',
				choices: [
					{ value: true, label: 'On' },
					{ value: false, label: 'Off' }
				]
			}
		],
		describe: (c) => `71 tiles${c.farmers === false ? ', no farmers' : ', with farmers'}`,
		load: () => import('./games/marchwall.js').then((m) => m.marchwall)
	},
	taproom: {
		id: 'taproom' as const,
		name: 'Taproom',
		blurb:
			'Eight evenings running a bustling tavern: draft dice, serve regulars and nobles, brew beer and upgrade your house.',
		howItPlays: [
			'Draw guests and staff from your deck until every table is full.',
			'Draft white dice around the table and place them on your tavern.',
			'Earn thalers and beer to upgrade equipment and attract nobles over eight evenings.'
		],
		minutes: [35, 50],
		genre: 'Dice & deck-building',
		weight: 'light',
		seats: [2, 4],
		defaultSeats: 4,
		defaultConfig: {},
		options: [],
		describe: () => 'eight evenings',
		load: () => import('./games/taproom.js').then((m) => m.taproom)
	},
	mainline: {
		id: 'mainline' as const,
		name: 'Mainline',
		blurb:
			'Collect train cards, build railways across Europe and join the cities on your secret tickets before someone takes the line you need.',
		howItPlays: [
			'Take train cards, or spend a set of one colour to build a route.',
			'Your secret tickets name cities to join: done they score, missed they cost.',
			'When someone runs out of trains, everyone gets a last turn and tickets are counted.'
		],
		minutes: [30, 60],
		genre: 'Route building',
		weight: 'light',
		seats: [2, 5],
		defaultSeats: 4,
		defaultConfig: {},
		options: [],
		describe: () => 'one map of Europe',
		load: () => import('./games/mainline.js').then((m) => m.mainline)
	},
	colossi: {
		id: 'colossi' as const,
		name: 'Colossi',
		blurb:
			'Everyone picks a card at once and passes the rest. Build a city over three ages, trade with your neighbours and raise a monument the world will remember.',
		howItPlays: [
			'Pick one card from your hand, all at the same time, then pass the rest to your neighbour.',
			'Build the card, use it to raise your monument, or sell it for coins.',
			'After each age you measure armies with both neighbours; after three, every point is counted.'
		],
		minutes: [25, 45],
		genre: 'Card drafting',
		weight: 'medium',
		seats: [3, 7],
		defaultSeats: 4,
		defaultConfig: { sides: 'dealt' },
		options: [
			{
				key: 'sides',
				label: 'Monument sides',
				help: 'Every monument has a day side and a night side with other stages.',
				choices: [
					{ value: 'dealt', label: 'Dealt', hint: 'Each player’s side is drawn at random.' },
					{
						value: 'day',
						label: 'Day',
						hint: 'The simpler side for everyone: best for a first game.'
					},
					{
						value: 'choose',
						label: 'Choose',
						hint: 'You choose your side once you see your monument.'
					}
				]
			}
		],
		describe: (c) =>
			c.sides === 'day' ? 'day sides' : c.sides === 'choose' ? 'choose your side' : 'sides dealt',
		fresh: true,
		load: () => import('./games/colossi.js').then((m) => m.colossi)
	},
	hedgerow: {
		id: 'hedgerow' as const,
		name: 'Hedgerow',
		blurb:
			'Fill a small reserve with wild birds. Each one makes its habitat give more, and calls when you use it: the longer the row, the more a turn does.',
		howItPlays: [
			'Play a bird into the copse, the meadow or the mere, or use one of them.',
			'A habitat gives food, eggs or cards, then its birds call one after another.',
			'After four rounds, birds, eggs, stores, surveys and secret studies are counted.'
		],
		minutes: [40, 70],
		genre: 'Engine building',
		weight: 'medium',
		seats: [1, 5],
		defaultSeats: 3,
		defaultConfig: { surveys: 'most', twitcher: 'keen', competitive: false },
		options: [
			{
				key: 'surveys',
				label: 'Surveys',
				help: 'Each round’s goal pays whoever has most of it, or everyone for each one they have.',
				choices: [
					{ value: 'most', label: 'Most of it' },
					{ value: 'each', label: 'One for each' }
				]
			},
			{
				key: 'twitcher',
				label: 'The Twitcher',
				seatsOnly: 1,
				help: 'Your rival when you play alone. Each bird they keep unseen is worth 3, 4 or 5 points.',
				choices: [
					{ value: 'casual', label: 'Casual' },
					{ value: 'keen', label: 'Keen' },
					{ value: 'obsessed', label: 'Obsessed' }
				]
			},
			{
				key: 'competitive',
				label: 'An eleventh plan',
				seatsOnly: 1,
				help: 'One more plan for the Twitcher, all of it towards the surveys.',
				choices: [
					{ value: false, label: 'No' },
					{ value: true, label: 'Yes' }
				]
			}
		],
		describe: (c, seats) =>
			seats === 1
				? 'alone against the Twitcher'
				: c.surveys === 'each'
					? 'gentle surveys'
					: 'four rounds',
		fresh: true,
		load: () => import('./games/hedgerow.js').then((m) => m.hedgerow)
	}
} satisfies Record<string, GameInfo>;

/** Every game this build has: the one list game ids are checked against. */
export type GameId = keyof typeof GAMES;

/** A seat's final place, as every game's outcome reports it (`agora_core::Place`). */
export interface Place {
	seat: number;
	score: number;
	/** 1-based; tied seats share a rank. */
	rank: number;
}

const BY_ID: Record<string, GameInfo & { id: GameId }> = GAMES;

export function isGameId(id: string): id is GameId {
	return Object.hasOwn(GAMES, id);
}

export function gameInfo(id: string): (GameInfo & { id: GameId }) | undefined {
	return isGameId(id) ? BY_ID[id] : undefined;
}

/** Whether a config turns expansion `id` on. */
export function isOn(config: unknown, id: string): boolean {
	return !!(config as Record<string, unknown> | null)?.[id];
}

/** The expansions a config plays, in the game's order (none for the base game). */
export function expansionsOf(info: GameInfo, config: unknown): GameExpansion[] {
	return (info.expansions ?? []).filter((x) => isOn(config, x.id));
}

/** The scenario a config plays for `x` (an expansion with choices), if any. */
export function choiceOf(x: GameExpansion, config: unknown) {
	const v = (config as Record<string, unknown> | null)?.[x.id];
	return x.choices?.find((c) => c.id === v) ?? null;
}

/** "Ashfleet", "Tidewild: New Shores". */
export function expansionLabel(x: GameExpansion, config: unknown): string {
	const c = choiceOf(x, config);
	return c ? `${x.name}: ${c.name}` : x.name;
}

/** "Emberholm · Ashfleet", or just "Emberholm" for the base game. */
export function tableTitle(info: GameInfo, config: unknown): string {
	const xs = expansionsOf(info, config);
	return xs.length
		? `${info.name} · ${xs.map((x) => expansionLabel(x, config)).join(' + ')}`
		: info.name;
}

/**
 * The config with exactly the expansions in `on` (ids the game has; others are off): `true`
 * for each, or for one with choices the value given (a choice valid beside the others; the first
 * such otherwise).
 */
export function withExpansions(
	info: GameInfo,
	config: Record<string, unknown>,
	on: Readonly<Record<string, unknown>>
): Record<string, unknown> {
	const rest: Record<string, unknown> = { ...config };
	const ids = (info.expansions ?? [])
		.filter((x) => x.id in on && on[x.id] !== false && on[x.id] != null)
		.map((x) => x.id);
	for (const x of info.expansions ?? []) {
		if (!ids.includes(x.id)) rest[x.id] = x.choices ? null : false;
		else if (x.choices) {
			const ok = choicesWith(x, ids);
			rest[x.id] = (ok.find((c) => c.id === on[x.id]) ?? ok[0] ?? x.choices[0]).id;
		} else rest[x.id] = true;
	}
	return rest;
}

/**
 * The config a link asks for: the game's options (`?targetScore=50`: any positive whole number
 * for a numeric one, else one of its choices: `?board=frost`)
 * and its expansions (`?ashfleet=true`, `?tidewild=newShores`; `true` picks the first scenario).
 */
export function configFromParams(
	info: GameInfo,
	params: { get(key: string): string | null }
): Record<string, unknown> {
	const config: Record<string, unknown> = { ...info.defaultConfig };
	for (const o of info.options) {
		const raw = params.get(o.key);
		const named = o.choices.find((c) => typeof c.value !== 'number' && String(c.value) === raw);
		const v = Number(raw);
		if (named) config[o.key] = named.value;
		else if (o.choices.every((c) => typeof c.value === 'number') && Number.isInteger(v) && v > 0)
			config[o.key] = v;
	}
	const on: Record<string, unknown> = {};
	for (const x of info.expansions ?? []) {
		const v = params.get(x.id);
		if (v === 'true' || v === '1' || x.choices?.some((c) => c.id === v)) on[x.id] = v;
	}
	return withExpansions(info, config, on);
}

/** The table sizes a game takes with these expansions on. */
export function seatRange(
	info: Pick<GameInfo, 'seats'>,
	on: readonly GameExpansion[]
): [number, number] {
	const top = Math.max(
		info.seats[1],
		...on.filter((x) => x.widens && x.seats).map((x) => x.seats![1])
	);
	return on.reduce<[number, number]>(
		(r, x) =>
			x.seats ? [Math.max(r[0], x.seats[0]), Math.min(r[1], x.widens ? top : x.seats[1])] : r,
		[info.seats[0], top]
	);
}

/** The table sizes a game takes with the expansions a config has on. */
export function seatsOf(info: GameInfo, config: unknown): [number, number] {
	return capSeats(info, config, seatRange(info, expansionsOf(info, config)));
}

/** `range` cut to what the config can seat (Briarwood: one faction per seat). */
export function capSeats(
	info: Pick<GameInfo, 'seatCap'>,
	config: unknown,
	range: [number, number]
): [number, number] {
	const cap = info.seatCap?.(config as Record<string, unknown>);
	return cap === undefined ? range : [Math.min(range[0], cap), Math.min(range[1], cap)];
}

export function games(): (GameInfo & { id: GameId })[] {
	return Object.values(BY_ID);
}

/** The games players are offered: every one that is ready. */
export const readyGames = () => games().filter((g) => !g.soon);

interface Loaded {
	module: GameModule;
	build: BuildInfo;
}
const loaded = new Map<string, Loaded>();
const loading = new Map<string, Promise<BuildInfo>>();

/** Fetches and starts a game's engine once. Throws for an unknown game. */
export function loadGame(id: string): Promise<BuildInfo> {
	const have = loaded.get(id);
	if (have) return Promise.resolve(have.build);
	let p = loading.get(id);
	if (!p) {
		const info = gameInfo(id);
		if (!info) return Promise.reject(new RuleError('setup', `unknown game ${id}`));
		p = info.load().then(async (module) => {
			await module.init();
			const build = JSON.parse(module.buildInfo()) as BuildInfo;
			loaded.set(id, { module, build });
			return build;
		});
		p.catch(() => loading.delete(id));
		loading.set(id, p);
	}
	return p;
}

/** For tests and scripts that already hold the module and its wasm bytes. */
export function loadGameSync(id: string, module: GameModule, wasm: BufferSource): BuildInfo {
	module.initSync({ module: wasm });
	const build = JSON.parse(module.buildInfo()) as BuildInfo;
	loaded.set(id, { module, build });
	return build;
}

/** The loaded engine's versions, or null if {@link loadGame} hasn't finished. */
export function gameBuild(id: string): BuildInfo | null {
	return loaded.get(id)?.build ?? null;
}

/** The loaded game's automatic moves. */
export function gameAuto(id: string): Autoplay | undefined {
	return loaded.get(id)?.module.auto;
}

/** The signing key a seat's secret makes, computed by the loaded game's engine. */
export function seatKey(game: string, secret: Uint8Array): string {
	const g = loaded.get(game);
	if (!g) throw new RuleError('setup', `the ${game} engine isn't loaded`);
	return g.module.seatKey(secret);
}

/**
 * A seat's engine. `secret` is the seat's stored 32-byte seed, `entropy` the randomness for what
 * it makes now. The game must be loaded.
 */
export function createEngine(
	game: string,
	setup: TableSetup,
	seat: number,
	secret: Uint8Array,
	entropy: Uint8Array = randomBytes(32)
): Engine {
	const g = loaded.get(game);
	if (!g) throw new RuleError('setup', `the ${game} engine isn't loaded`);
	try {
		return wrap(new g.module.Table(JSON.stringify(setup), seat, secret, entropy));
	} catch (e) {
		rethrow(e);
	}
}

/**
 * A local, deterministic engine for scripted tutorials. The game must be loaded.
 */
export function createScriptedEngine(
	game: string,
	setup: ScriptedSetup,
	script: ScriptedData = {}
): ScriptedEngine {
	const g = loaded.get(game);
	if (!g) throw new RuleError('setup', `the ${game} engine isn't loaded`);
	if (!g.module.ScriptedTable)
		throw new RuleError('setup', `${game} does not support scripted tutorials`);
	try {
		return wrapScripted(new g.module.ScriptedTable(JSON.stringify(setup), JSON.stringify(script)));
	} catch (e) {
		rethrow(e);
	}
}
