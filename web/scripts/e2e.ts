// End to end: real Chrome browsers play a game over WebRTC through a local PeerJS server, every
// seat played by its bot. Mid-game the host's tab is closed: a guest must take over hosting, the
// old host reopens the page and resumes its seat from IndexedDB, and the game must finish with
// every browser agreeing.
//
// Every page also keeps a fixed window (a phone or a desktop) and samples the size of its board
// (`[data-board]`) all game: the board must never change size while playing (a button or row
// appearing in one phase must not squeeze it).
//
//   quayside (default): 3 browsers, the host leaves while everyone is trading.
//   emberholm: 3 browsers, the host leaves a few turns into the game.
//   marchwall: 3 browsers, the host leaves once twenty tiles are down.
//   taproom: 3 browsers, the host leaves once the second evening has begun.
//   mainline: 3 browsers, the host leaves twelve turns in.
//   colossi: 3 browsers, the host leaves in the second age, with everyone's picks sealed. colossi7:
//     the same with all seven seats, each in its own browser.
//   hedgerow: 5 browsers, the host leaves in the first round. hedgerow2: 2 browsers; the guest waits
//     for the host, who hosts again on coming back.
//   briarwood: 4 browsers, one for each faction; the host leaves a few rounds into the game.
//   riverfolk: 5 browsers play Briarwood's Riverfolk Expansion (the Cult and the Company seated);
//     the host leaves a few rounds in. riverfolk7: all seven seats, a second Vagabond among them.
//   underworld: 5 browsers play Briarwood's Underworld Expansion (the Duchy and the Corvids
//     seated, on the Lake or the Mountain); the host leaves a few rounds in. underworld8: eight
//     seats with the Riverfolk too.
//   driftwake: 4 browsers; the host leaves while a contract is being flown, a few turns in.
//   driftwake2: 2 browsers with the hired hands; the host leaves a few turns in. With
//     only two people the guest waits for the host, who hosts again on coming back.
//   emberholm6: 6 browsers on the large island (paired turns), the host leaves after a second turn.
//   ashfleet: 4 browsers play Emberholm's Ashfleet expansion; the host leaves once the fleet has
//     landed. Every browser must show the expansion it agreed to.
//   ashfleet6: 6 browsers, Ashfleet on the large island; the host leaves on a second turn.
//   tidewild: 4 browsers play Tidewild's New Shores; the host leaves once a ship is out.
//   tidewild6: 6 browsers, Tidewild's Fogbound on its large map (mist draws, paired turns); the
//     host leaves on a second turn after some mist has lifted.
//   tidewild-ash: 4 browsers, Tidewild's Archipelago with Ashfleet; the host leaves once the fleet
//     has landed and a ship is out.
//   tidewild-ash6: 6 browsers, New Shores with Ashfleet on its large map; the host leaves on a
//     second turn.
//   tidewild-goals: 4 browsers, Tidewild's Lost Kin (a goal scenario); the host leaves once kin
//     have been brought home.
//
// Usage (from web/): bun run build && bun scripts/e2e.ts [quayside|marchwall|taproom|mainline|colossi|colossi7|hedgerow|hedgerow2|briarwood|riverfolk|riverfolk7|underworld|underworld8|driftwake|driftwake2|emberholm|emberholm6|ashfleet|ashfleet6|tidewild|tidewild6|tidewild-ash|tidewild-ash6|tidewild-goals]
// Env: CHROME (browser binary), HEADFUL=1 to watch.
import type { BrowserContext, Page } from 'puppeteer-core';
import {
	launch,
	log,
	newPage,
	run,
	startPeer,
	startWeb,
	state as stateOf,
	until
} from './e2e-lib.js';

// `E2E_SLOT=1`, `2`…: its own ports, so runs can go side by side
const SLOT = Number(process.env.E2E_SLOT ?? 0);
const PEER_PORT = 9137 + SLOT;
const WEB_PORT = 4317 + SLOT;
const GAME = process.argv[2] ?? 'quayside';
const PLAN = {
	quayside: {
		seats: 3,
		code: 'E2EQS',
		query: '&game=quayside&seats=3',
		midGame: (s: State) =>
			s.snapshot?.public?.phase === 'trading' && (s.snapshot?.public?.year ?? 0) >= 1,
		what: 'while trading in year 2'
	},
	marchwall: {
		seats: 3,
		code: 'E2EMW',
		query: '&game=marchwall&seats=3',
		midGame: (s: State) => (s.snapshot?.public?.board?.length ?? 0) >= 20,
		what: 'twenty tiles in'
	},
	taproom: {
		seats: 3,
		code: 'E2ETP',
		query: '&game=taproom&seats=3',
		midGame: (s: State) => (s.snapshot?.public?.turn ?? 0) >= 2,
		what: 'two evenings in'
	},
	mainline: {
		seats: 3,
		code: 'E2EML',
		query: '&game=mainline&seats=3',
		midGame: (s: State) => (s.snapshot?.public?.history?.length ?? 0) >= 12,
		what: 'twelve turns in'
	},
	colossi: {
		seats: 3,
		code: 'E2ECL',
		query: '&game=colossi&seats=3',
		midGame: (s: State) => (s.snapshot?.public?.history?.length ?? 0) >= 8,
		what: 'two picks into the second age'
	},
	colossi7: {
		seats: 7,
		code: 'E2EC7',
		query: '&game=colossi&seats=7',
		midGame: (s: State) => (s.snapshot?.public?.history?.length ?? 0) >= 8,
		what: 'two picks into the second age'
	},
	hedgerow: {
		seats: 5,
		code: 'E2EHG',
		query: '&game=hedgerow&seats=5',
		midGame: (s: State) => (s.snapshot?.public?.eventCount ?? 0) >= 60,
		what: 'in the first round'
	},
	hedgerow2: {
		seats: 2,
		code: 'E2EH2',
		query: '&game=hedgerow&seats=2',
		midGame: (s: State) => (s.snapshot?.public?.eventCount ?? 0) >= 40,
		what: 'in the first round'
	},
	briarwood: {
		seats: 4,
		code: 'E2EBW',
		query: '&game=briarwood&seats=4',
		midGame: (s: State) => (s.snapshot?.public?.logged ?? 0) > 120,
		what: 'a few rounds in'
	},
	riverfolk: {
		seats: 5,
		code: 'E2ERF',
		query: '&game=briarwood&seats=5&riverfolk=true',
		midGame: (s: State) => (s.snapshot?.public?.logged ?? 0) > 120 && !!s.snapshot?.public?.cult,
		what: 'a few rounds in, with the Cult on the board'
	},
	riverfolk7: {
		seats: 7,
		code: 'E2ER7',
		query: '&game=briarwood&seats=7&riverfolk=true',
		midGame: (s: State) => (s.snapshot?.public?.logged ?? 0) > 160 && !!s.snapshot?.public?.company,
		what: 'seven seats, a few rounds in'
	},
	underworld: {
		seats: 5,
		code: 'E2EUW',
		query: '&game=briarwood&seats=5&underworld=true&board=lake',
		midGame: (s: State) =>
			(s.snapshot?.public?.logged ?? 0) > 120 &&
			!!s.snapshot?.public?.duchy &&
			!!s.snapshot?.public?.corvid,
		what: 'a few rounds in, on the Lake, with the Duchy and the Corvids seated'
	},
	underworld8: {
		seats: 8,
		code: 'E2EU8',
		query: '&game=briarwood&seats=8&underworld=true&riverfolk=true&board=mountain',
		midGame: (s: State) => (s.snapshot?.public?.logged ?? 0) > 160,
		what: 'eight seats on the Mountain, a few rounds in'
	},
	driftwake: {
		seats: 4,
		code: 'E2EDW',
		query: '&game=driftwake&seats=4',
		midGame: (s: State) =>
			(s.snapshot?.public?.turn ?? 0) >= 4 && s.snapshot?.public?.phase === 'execute',
		what: 'while a contract is flown, four turns in'
	},
	driftwake2: {
		seats: 2,
		code: 'E2EDT',
		query: '&game=driftwake&seats=2',
		midGame: (s: State) => (s.snapshot?.public?.turn ?? 0) >= 4,
		what: 'four turns in'
	},
	emberholm: {
		seats: 3,
		code: 'E2EEH',
		query: '&game=emberholm&seats=3',
		midGame: (s: State) => (s.snapshot?.public?.turn ?? 0) >= 8,
		what: 'eight turns in'
	},
	emberholm6: {
		seats: 6,
		code: 'E2EH6',
		query: '&game=emberholm&seats=6',
		midGame: (s: State) => (s.snapshot?.public?.turn ?? 0) >= 8 && s.snapshot?.public?.lead != null,
		what: 'on a second turn, eight turns in'
	},
	ashfleet: {
		seats: 4,
		code: 'E2EAF',
		query: '&game=emberholm&seats=4&ashfleet=true',
		midGame: (s: State) =>
			!!s.snapshot?.public?.expansions?.includes('ashfleet') &&
			(s.snapshot?.public?.ashfleet?.attacks ?? 0) >= 1,
		what: 'after the fleet has landed'
	},
	ashfleet6: {
		seats: 6,
		code: 'E2EA6',
		query: '&game=emberholm&seats=6&ashfleet=true',
		midGame: (s: State) =>
			!!s.snapshot?.public?.expansions?.includes('ashfleet') &&
			(s.snapshot?.public?.turn ?? 0) >= 8 &&
			s.snapshot?.public?.lead != null,
		what: 'on an Ashfleet second turn, eight turns in'
	},
	tidewild: {
		seats: 4,
		code: 'E2ETW',
		query: '&game=emberholm&seats=4&tidewild=newShores',
		midGame: (s: State) =>
			s.snapshot?.public?.tidewild?.scenario === 'newShores' &&
			(s.snapshot?.public?.tidewild?.ships.some((x) => x !== null) ?? false) &&
			(s.snapshot?.public?.turn ?? 0) >= 8,
		what: 'with ships out, eight turns in'
	},
	tidewild6: {
		seats: 6,
		code: 'E2ET6',
		query: '&game=emberholm&seats=6&tidewild=fogbound',
		midGame: (s: State) =>
			s.snapshot?.public?.tidewild?.scenario === 'fogbound' &&
			(s.snapshot?.public?.turn ?? 0) >= 8 &&
			s.snapshot?.public?.lead != null,
		what: 'on a Fogbound second turn, eight turns in'
	},
	'tidewild-ash': {
		seats: 4,
		code: 'E2ETA',
		query: '&game=emberholm&seats=4&ashfleet=true&tidewild=archipelago',
		midGame: (s: State) =>
			!!s.snapshot?.public?.expansions?.includes('ashfleet') &&
			s.snapshot?.public?.tidewild?.scenario === 'archipelago' &&
			(s.snapshot?.public?.ashfleet?.attacks ?? 0) >= 1 &&
			(s.snapshot?.public?.tidewild?.ships.some((x) => x !== null) ?? false),
		what: 'after the fleet has landed, with ships out'
	},
	'tidewild-ash6': {
		seats: 6,
		code: 'E2ET7',
		query: '&game=emberholm&seats=6&ashfleet=true&tidewild=newShores',
		midGame: (s: State) =>
			!!s.snapshot?.public?.expansions?.includes('ashfleet') &&
			s.snapshot?.public?.tidewild?.scenario === 'newShores' &&
			(s.snapshot?.public?.turn ?? 0) >= 8 &&
			s.snapshot?.public?.lead != null,
		what: 'on a second turn with both expansions, eight turns in'
	},
	'tidewild-goals': {
		seats: 4,
		code: 'E2ETG',
		query: '&game=emberholm&seats=4&tidewild=lostKin',
		midGame: (s: State) =>
			s.snapshot?.public?.tidewild?.scenario === 'lostKin' &&
			(s.snapshot?.public?.tidewild?.goal?.tally.some((n) => n > 0) ?? false),
		what: 'after kin have been brought home'
	}
}[GAME];
if (!PLAN) throw new Error(`no end-to-end plan for ${GAME}`);
const CODE = PLAN.code;
const SEATS = PLAN.seats;

interface Snap {
	logLen: number;
	digest: string;
	activity: string;
	stage: { kind: string; reason?: string | null; cheaters?: number[] };
	rejections: { seat: number; reason: string }[];
	public?: {
		phase?: string;
		year?: number;
		turn?: number;
		/** Briarwood: events ever logged. */
		logged?: number;
		/** Marchwall: the tiles laid. */
		board?: unknown[];
		lead?: number | null;
		expansions?: string[];
		ashfleet?: { attacks: number } | null;
		tidewild?: {
			scenario: string;
			ships: (number | null)[];
			mist: number;
			goal?: { tally: number[] } | null;
		} | null;
	} | null;
}
interface State {
	phase: string;
	isHost: boolean;
	awaiting: string | null;
	epoch: number;
	seat: number | null;
	snapshot: Snap | null;
	/** Seats this browser is linked to directly. */
	mesh: number[];
}

const pages: Page[] = [];

await run(
	async () => {
		startPeer(PEER_PORT);
		const ORIGIN = await startWeb(WEB_PORT, { peer: PEER_PORT });
		const browser = await launch();
		const contexts: BrowserContext[] = [];

		/** Seat i's window: phones and desktops in turn. */
		const VIEWPORTS = Array.from({ length: SEATS }, (_, i) =>
			i % 2 ? { width: 390, height: 844 } : { width: 1280, height: 800 }
		);
		async function open(ctx: BrowserContext, url: string, seat: number): Promise<Page> {
			const page = await newPage(ctx, { signaling: 'self', iceServers: [] });
			await page.setViewport(VIEWPORTS[seat]);
			page.on('pageerror', (e) => log(`  seat ${seat} PAGE ERROR: ${(e as Error).message}`));
			// Every distinct board size seen from a moment after play starts until the game is over.
			await page.evaluateOnNewDocument(() => {
				const w = window as unknown as {
					__boardSizes: string[];
					__agora?: () => {
						phase?: string;
						snapshot?: { stage?: { kind?: string }; public?: { phase?: { type?: string } } };
					};
				};
				w.__boardSizes = [];
				let since = 0;
				setInterval(() => {
					const s = w.__agora?.();
					const el = document.querySelector('[data-board]');
					if (!el || s?.phase !== 'playing' || s.snapshot?.stage?.kind === 'done') return;
					// A table with many seats picks factions for a while: the mat has no faction yet.
					if (s.snapshot?.public?.phase?.type === 'setup') return;
					// Let the first layout settle (fonts, the board's first paint).
					if (!since) since = Date.now();
					if (Date.now() - since < 3000) return;
					const r = el.getBoundingClientRect();
					const size = `${Math.round(r.width)}x${Math.round(r.height)}`;
					if (!w.__boardSizes.includes(size)) w.__boardSizes.push(size);
				}, 200);
			});
			// Move notifications: seat 1 is away (tab hidden), everyone else is looking. Each records
			// what it shows, and the closes it asks for, instead of trusting a headless desktop.
			await ctx.overridePermissions(new URL(url).origin, ['notifications']);
			await page.evaluateOnNewDocument((away: boolean) => {
				localStorage.setItem('agora.notifyTurns', '1');
				localStorage.setItem('agora.notifyAsked', '1');
				Object.defineProperty(document, 'hidden', { get: () => away });
				document.hasFocus = () => !away;
				const w = window as unknown as {
					__notes: string[];
					__closes: number;
					__watch: boolean;
				};
				// the away player answers once the story has ended, as a person would, until told once
				w.__watch = away;
				w.__notes = [];
				w.__closes = 0;
				if (typeof ServiceWorkerRegistration !== 'undefined') {
					const proto = ServiceWorkerRegistration.prototype;
					proto.showNotification = async function (title: string, o?: NotificationOptions) {
						w.__watch = false;
						w.__notes.push(`${title} | ${o?.body} | ${o?.tag}`);
					};
					const get = proto.getNotifications;
					proto.getNotifications = function (f?: GetNotificationOptions) {
						w.__closes++;
						return get.call(this, f).catch(() => []);
					};
				}
			}, seat === 1);
			await page.goto(url);
			return page;
		}
		const state = (p: Page) => stateOf<State>(p);

		for (let i = 0; i < SEATS; i++) contexts.push(await browser.createBrowserContext());
		pages.push(await open(contexts[0], `${ORIGIN}/room?code=${CODE}&host=1&bot=1${PLAN.query}`, 0));
		await until('host lobby', async () => (await state(pages[0]))?.phase === 'lobby');
		log('host is up');
		for (let i = 1; i < SEATS; i++) {
			pages.push(await open(contexts[i], `${ORIGIN}/room?code=${CODE}&bot=1`, i));
			await until(`guest ${i} seated`, async () => (await state(pages[i]))?.seat === i);
		}
		log('everyone seated over WebRTC');
		await until('host sees a full table', async () => {
			const s = (await state(pages[0])) as (State & { players: unknown[] }) | undefined;
			return (s?.players.length ?? 0) === SEATS;
		});
		const clicked = await pages[0].evaluate(() => {
			const b = [...document.querySelectorAll('button')].find((b) =>
				b.textContent?.includes('Start the game')
			);
			b?.click();
			return b ? `${b.textContent?.trim()} disabled=${b.disabled}` : 'no button';
		});
		log(`clicked: ${clicked}`);
		await until(
			'the deal starts',
			async () => (await state(pages[0]))?.phase === 'playing',
			10_000
		);
		log('dealt');

		const lens = async () =>
			Promise.all(pages.map(async (p) => (await state(p))?.snapshot?.logLen ?? 0));
		await until('every browser linked to every other', async () => {
			const all = await Promise.all(pages.map(state));
			return all.every((s) => s?.mesh.length === SEATS - 1);
		});
		log('the seats are linked directly (mesh)');
		await until(
			PLAN.what,
			async () => (await Promise.all(pages.map(state))).every((s) => s && PLAN.midGame(s)),
			300_000
		);
		log(`${PLAN.what}, at log lengths ${await lens()}; closing the host's tab`);
		await pages[0].close();

		const guests = pages.slice(1);
		if (SEATS === 2) {
			await until('the guest waits', async () => (await state(guests[0]))?.awaiting === 'others');
			log('one of two people is too few to go on: the guest waits');
		} else {
			const newHost = await until('a guest takes over', async () => {
				for (const p of guests) {
					const s = await state(p);
					if (s?.isHost) return s;
				}
				return null;
			});
			log(`seat ${newHost.seat} is hosting epoch ${newHost.epoch}`);
		}
		for (const p of guests) {
			const s = (await state(p)) as (State & { trace?: string[] }) | undefined;
			log(`  seat ${s?.seat} trace: ${s?.trace?.join(' | ')}`);
		}

		pages[0] = await open(contexts[0], `${ORIGIN}/room?code=${CODE}&bot=1`, 0);
		await until('old host resumes', async () => {
			const s = await state(pages[0]);
			return s?.phase === 'playing' && s.isHost === (SEATS === 2) && s.seat === 0;
		});
		log('the old host resumed its seat from IndexedDB');

		let lastTold = Date.now();
		let lastAt = '';
		const finals = await until(
			'the game ends everywhere',
			async () => {
				const all = await Promise.all(pages.map(state));
				if (Date.now() - lastTold > 30_000) {
					lastTold = Date.now();
					// no move in 30 s: the game is stuck, so say everything each table knows
					const at = all.map((s) => s?.snapshot?.logLen).join();
					if (at === lastAt)
						all.forEach((s, i) => log(`  STUCK seat ${i}: ${JSON.stringify(s)?.slice(0, 6000)}`));
					lastAt = at;
					log(
						`  still playing: ${all.map((s, i) => `seat ${i} ${s?.phase} ${s?.snapshot?.stage.kind} log ${s?.snapshot?.logLen}`).join(', ')}`
					);
				}
				return all.every((s) => s?.snapshot?.stage.kind === 'done') ? all : null;
			},
			300_000
		);
		const digests = new Set(finals.map((s) => s!.snapshot!.digest));
		const stage = finals[0]!.snapshot!.stage;
		log(
			`game over at log length ${finals[0]!.snapshot!.logLen}; ${digests.size} distinct log digest(s)`
		);
		if (digests.size !== 1) throw new Error('browsers disagree about the log');
		if (stage.reason || stage.cheaters?.length)
			throw new Error(`unclean end: ${JSON.stringify(stage)}`);
		const rejected = finals.flatMap((s) => s!.snapshot!.rejections);
		log(
			`rejected moves seen: ${rejected.length} (${[...new Set(rejected.map((r) => r.reason))].join('; ')})`
		);
		const sizes = await Promise.all(
			pages.map((p) =>
				p.evaluate(() => (window as unknown as { __boardSizes: string[] }).__boardSizes)
			)
		);
		sizes.forEach((sz, i) =>
			log(`  seat ${i} at ${VIEWPORTS[i].width}x${VIEWPORTS[i].height}: board ${sz.join(', ')}`)
		);
		// The host that left may be back for less time than a board takes to be measured.
		const moved = sizes.findIndex((sz, i) => sz.length > 1 || (!sz.length && i !== 0));
		if (moved >= 0)
			throw new Error(`seat ${moved}'s board changed size mid-game: ${sizes[moved].join(' → ')}`);
		log('every board kept its size all game');
		const notes = await Promise.all(
			pages.map((p) =>
				p.evaluate(() => {
					const w = window as unknown as { __notes: string[]; __closes: number };
					return { notes: w.__notes, closes: w.__closes };
				})
			)
		);
		notes.forEach((n, i) =>
			log(
				`  seat ${i}: ${n.notes.length} move notification(s), ${n.closes} close(s)${n.notes[0] ? ` e.g. "${n.notes[0]}"` : ''}`
			)
		);
		if (!notes[1]?.notes.length) throw new Error('the away seat was never told it was its move');
		if (
			!notes[1]!.notes.every(
				(n) => n.startsWith("It's your move | ") && n.includes(`table ${CODE}`)
			)
		)
			throw new Error(`unexpected notification text: ${notes[1]!.notes[0]}`);
		if (notes[1]!.closes < 1) throw new Error("the away seat's notification was never closed");
		const told = notes.findIndex((n, i) => i !== 1 && n.notes.length > 0);
		if (told >= 0) throw new Error(`seat ${told} was notified while looking at the table`);
		log('only the away seat was notified, and its notification closed when it moved');
	},
	async () => {
		for (const p of pages) {
			const s = (await stateOf(p).catch(() => null)) as
				| (State & {
						message?: string;
						trace?: string[];
						snapshot: Snap & { waitingOn: number[]; public: { phase: string } | null };
				  })
				| null
				| undefined;
			if (s)
				log(
					`seat ${s.seat} ${s.phase} host=${s.isHost} epoch=${s.epoch} log=${s.snapshot?.logLen} ${s.snapshot?.activity} waiting=${s.snapshot?.waitingOn} game=${JSON.stringify(s.snapshot?.public?.phase)} prompts=${JSON.stringify((s.snapshot?.public as { prompts?: unknown } | null)?.prompts)} legal=${(s.snapshot as { legal?: unknown[] } | null)?.legal?.length} msg=${s.message} trace=${JSON.stringify(s.trace?.slice(-6))} rej=${JSON.stringify(s.snapshot?.rejections)}`
				);
		}
	}
);
