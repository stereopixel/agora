// Reloads, crashes and second tabs in real browsers (WebRTC, a real signaling server):
//   1. in the lobby the host reloads: the same table comes back, with its bot and its guest; the
//      guest reloads and keeps the chair;
//   2. mid-game the host reloads, twice: it is still the host and nobody else took over;
//   3. a guest reloads; the host's network dies (page killed): a guest takes over after the grace,
//      and a newcomer's invite still finds the game;
//   4. with a second player gone the last one waits, and it goes on once enough are back;
//   5. the old host comes back as a guest, and opening the table in a second tab asks first.
//
//   bun run build && bun scripts/e2e-reconnect.ts          (KIT_OUT=<dir> for another build)
import type { BrowserContext, Page } from 'puppeteer-core';
import { click, launch, log, newPage, run, startPeer, startWeb, state, until } from './e2e-lib';

const SLOT = Number(process.env.E2E_SLOT ?? 0);
const [PEER_PORT, WEB_PORT] = [9170 + SLOT, 4870 + SLOT];
const CODE = 'RLD7K';

interface State {
	phase: string;
	isHost: boolean;
	epoch: number;
	seat: number | null;
	awaiting: string | null;
	paused: boolean;
	message: string | null;
	players: { seat: number; name: string; online: boolean; bot: boolean }[];
	snapshot: { logLen: number; stage: { kind: string } } | null;
}

const check = (what: string, ok: unknown) => {
	if (!ok) throw new Error(what);
};
const text = (p: Page) => p.evaluate(() => document.body.innerText);

await run(async () => {
	startPeer(PEER_PORT);
	const ORIGIN = await startWeb(WEB_PORT, { peer: PEER_PORT });
	const browser = await launch();
	const st = (p: Page) => state<State>(p);
	async function open(ctx: BrowserContext, name: string, url: string) {
		const page = await newPage(ctx, { signaling: 'self', iceServers: [] }, name);
		await page.evaluateOnNewDocument(
			(n) => localStorage.setItem('agora.profile', JSON.stringify({ name: n })),
			name
		);
		await page.goto(ORIGIN + url);
		return page;
	}
	const [anaCtx, boCtx, cyCtx] = await Promise.all(
		[0, 1, 2].map(() => browser.createBrowserContext())
	);
	const hostUrl = `/room?code=${CODE}&host=1&game=quayside&seats=4&bot=1`;
	const ana = await open(anaCtx, 'Ana', hostUrl);
	await until('the lobby opens', async () => (await st(ana))?.phase === 'lobby');
	const bo = await open(boCtx, 'Bo', `/room?code=${CODE}&bot=1`);
	await until('Bo is seated', async () => (await st(bo))?.seat === 1);
	await until('Ana adds a bot', () => click(ana, 'Add a bot'));
	await until('three at the table', async () => (await st(ana))?.players.length === 3);

	// 1. The lobby survives both reloads.
	let t = Date.now();
	await ana.reload();
	await until('Ana hosts the same lobby', async () => {
		const s = await st(ana);
		return s?.isHost && s.players.length === 3 && s.players.every((p) => p.online);
	});
	const guest = await until('Bo is back in it', async () => {
		const s = await st(bo);
		return s?.phase === 'lobby' && s;
	});
	check('Bo changed chairs', guest.seat === 1);
	log(`lobby: the host reloaded; everyone was back in ${Date.now() - t} ms`);
	t = Date.now();
	await bo.reload();
	await until('Bo keeps the chair', async () => (await st(bo))?.seat === 1);
	await until('Ana sees Bo', async () => (await st(ana))?.players.every((p) => p.online));
	log(`lobby: a guest reloaded and kept the chair (${Date.now() - t} ms)`);

	const cy = await open(cyCtx, 'Cy', `/room?code=${CODE}&bot=1`);
	await until('Cy is seated', async () => (await st(cy))?.seat === 3);
	const all = [ana, bo, cy];
	await until('Ana starts', async () => {
		await click(ana, 'Start the game');
		return (await st(ana))?.phase === 'playing';
	});
	const moving = async (what: string, pages: Page[]) => {
		const from = await Promise.all(pages.map(async (p) => (await st(p))?.snapshot?.logLen ?? 0));
		await until(what, async () => {
			const now = await Promise.all(pages.map(st));
			return now.every(
				(s, i) =>
					s?.phase === 'playing' &&
					(s.snapshot!.stage.kind === 'done' || s.snapshot!.logLen > from[i])
			);
		});
	};
	await moving('the game runs', all);

	// 2. The host stays the host.
	for (const epoch of [1, 2]) {
		t = Date.now();
		await ana.reload();
		await until('Ana hosts again', async () => {
			const s = await st(ana);
			return s?.phase === 'playing' && s.isHost && s.epoch === epoch;
		});
		const took = Date.now() - t;
		await until('the others are with her', async () =>
			(await Promise.all([bo, cy].map(st))).every(
				(s) => s?.phase === 'playing' && s.epoch === epoch
			)
		);
		log(
			`game: the host reloaded and hosts again after ${took} ms, all back at ${Date.now() - t} ms`
		);
		check('someone else took over', !(await st(bo))!.isHost && !(await st(cy))!.isHost);
		await moving('the game goes on', all);
	}

	// 3. A guest reloads; then the host is gone for good.
	t = Date.now();
	await bo.reload();
	await until('Bo is back', async () => (await st(bo))?.phase === 'playing');
	log(`game: a guest reloaded and was back in ${Date.now() - t} ms`);
	await moving('the game goes on', all);
	t = Date.now();
	await ana.close();
	await until('Bo waits for her', async () => (await st(bo))?.awaiting === 'host', 15_000);
	await until('a guest hosts', async () =>
		(await Promise.all([bo, cy].map(st))).some((s) => s?.isHost)
	);
	const took = Date.now() - t;
	check(`took over after only ${took} ms`, took > 8000);
	log(`game: the host's page was gone; a guest took over after ${took} ms`);

	// The invite still finds the game, though it moved to another host.
	const dee = await open(await browser.createBrowserContext(), 'Dee', `/join?code=${CODE}`);
	await until('Dee is told it started', async () =>
		(await text(dee)).includes('This game has already started')
	);
	await dee.close();
	log('an invite opened now says the game has started');

	// 4. One of three people is too few: nothing is logged until someone returns.
	await cy.close();
	await until('Bo waits for the others', async () => {
		const s = await st(bo);
		return s?.paused || s?.awaiting === 'others';
	});
	await until('the table says so', async () => (await text(bo)).includes('Waiting for the others'));
	const stuck = (await st(bo))!.snapshot!.logLen;
	await new Promise((r) => setTimeout(r, 3000));
	check('Bo played on alone', (await st(bo))!.snapshot!.logLen === stuck);
	log('alone, the last player waits');

	// 5. She returns as a guest; a second tab of hers asks before taking the seat.
	const back = await open(anaCtx, 'Ana', hostUrl);
	await until('Ana is back', async () => (await st(back))?.phase === 'playing');
	await until('Bo goes on with her', async () => {
		const s = await st(bo);
		return s?.phase === 'playing' && !s.paused;
	});
	const hosts = (await Promise.all([bo, back].map(st))).filter((s) => s?.isHost);
	check('two hosts', hosts.length === 1);
	const cyBack = await open(cyCtx, 'Cy', `/room?code=${CODE}&bot=1`);
	await until('Cy is back', async () => (await st(cyBack))?.phase === 'playing');
	log('two of three were enough to go on; the third came back');
	const second = await open(anaCtx, 'Ana (2nd tab)', hostUrl);
	await until('the second tab asks', async () => (await text(second)).includes('in another tab'));
	check('the first tab lost its seat', (await st(back))!.phase === 'playing');
	await click(second, 'Play here');
	await until('it plays there', async () => (await st(second))?.phase === 'playing');
	await until('the first tab says so', async () => (await text(back)).includes('in another tab'));
	log('a second tab asked first, then took the seat over');

	const last = [second, bo, cyBack];
	await until(
		'the game ends',
		async () => (await Promise.all(last.map(st))).every((s) => s?.snapshot?.stage.kind === 'done'),
		120_000
	);
	const digests = new Set(
		(await Promise.all(last.map(st))).map((s) => (s!.snapshot as { digest?: string }).digest)
	);
	check('browsers disagree about the log', digests.size === 1);
	log('the game played to the end with one log');
});
