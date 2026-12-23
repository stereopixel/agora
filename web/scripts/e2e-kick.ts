// End to end for keeping a table to the people meant to be at it, in real Chrome browsers over
// WebRTC (a local PeerJS server, the API for relay credentials, the dev coturn relay):
//
//   1. the host opens a private table; Bo joins through the invite link (the password rides in
//      its #fragment), Cy with the code alone and is asked for the password, then types it;
//   2. Mallory joins, the host removes her from the lobby, and reloading doesn't get her back in;
//   3. Di joins with "Hide my IP address" on: her browser offers only relayed addresses;
//   4. the game starts, Di never plays, and the others vote her off from the Players sheet: her
//      page says so, a bot takes her seat and the game finishes with one log on every browser.
//
// Needs: `just db` (Postgres, migrated) and `just turn` (the dev relay), then from web/:
//   bun run build && bun scripts/e2e-kick.ts
// Env: CHROME (browser binary), HEADFUL=1 to watch.
import type { BrowserContext, Page } from 'puppeteer-core';
import {
	click,
	launch,
	log,
	newPage,
	run,
	sleep,
	startApi,
	startPeer,
	startWeb,
	state as stateOf,
	until
} from './e2e-lib.js';

const PEER_PORT = 9139;
const WEB_PORT = 4319;
const API_PORT = 4399;
const CODE = 'E2EKK';
const PASSWORD = 'otter-rain-42';

interface State {
	phase: string;
	seat: number | null;
	refusal: string | null;
	message: string | null;
	players: { seat: number; name: string; bot: boolean }[];
	snapshot: {
		logLen: number;
		digest: string;
		stage: { kind: string; cheaters: number[]; abandoned: number[] };
		kicked: number[];
		handedOver: number[];
		rejections: { seat: number; reason: string }[];
	} | null;
}

const config = {
	signaling: 'self',
	iceServers: [],
	turn: 'api',
	entitlementKeys: [],
	store: false
};

await run(async () => {
	startPeer(PEER_PORT);
	const ORIGIN = await startWeb(WEB_PORT, { peer: PEER_PORT, api: API_PORT });
	// The API (sales off) only hands out relay credentials here.
	await startApi(API_PORT, ORIGIN, { STORE: 'false' });
	log('API, signaling and web are up');
	const browser = await launch();

	/** A page in its own browser (storage), named, optionally hiding its address. */
	async function open(ctx: BrowserContext, name: string, url: string, hide = false) {
		const page = await newPage(ctx, config, name);
		await page.evaluateOnNewDocument(
			(n, h) => {
				localStorage.setItem('agora.profile', JSON.stringify({ name: n }));
				if (h) localStorage.setItem('agora.relayOnly', '1');
				// Every ICE candidate this page offers anyone: what the others could learn about it.
				const w = window as unknown as { __candidates: string[] };
				w.__candidates = [];
				const Orig = window.RTCPeerConnection;
				window.RTCPeerConnection = class extends Orig {
					constructor(cfg?: RTCConfiguration) {
						super(cfg);
						this.addEventListener('icecandidate', (e) => {
							if (e.candidate?.type) w.__candidates.push(e.candidate.type);
						});
					}
				} as typeof RTCPeerConnection;
			},
			name,
			hide
		);
		await page.goto(url);
		return page;
	}
	const state = (p: Page) => stateOf<State>(p);
	const text = (p: Page) => p.evaluate(() => document.body.innerText);

	const ctx = async (): Promise<BrowserContext> => browser.createBrowserContext();
	const hash = `#${new URLSearchParams({ pw: PASSWORD })}`;

	// 1. A private table. `bot=1` plays the seat (and exposes its state to this script).
	const host = await open(
		await ctx(),
		'Ana',
		`${ORIGIN}/room?code=${CODE}&host=1&bot=1&targetScore=26${hash}`
	);
	await until('the host is in the lobby', async () => (await state(host))?.phase === 'lobby');
	if (!(await text(host)).includes(PASSWORD)) throw new Error('the host page hides its password');

	// Bo follows the bare code-only invite link (live peek fetches game details) and takes a seat.
	const bo = await open(await ctx(), 'Bo', `${ORIGIN}/join?code=${CODE}${hash}`);
	await until('Bo sees the invitation', async () => click(bo, 'Take a seat'));
	await until('Bo is in the lobby', () =>
		bo.evaluate(
			(h) =>
				location.pathname === '/room' &&
				location.hash === h &&
				document.body.innerText.includes('Waiting for'),
			hash
		)
	);
	// That page doesn't play by itself; reopen it as one that does (same browser, same seat).
	await bo.goto(`${ORIGIN}/room?code=${CODE}&bot=1${hash}`);
	await until('Bo is seated', async () => (await state(bo))?.seat === 1);
	log('Bo joined through the invite link (password in the fragment)');

	// Cy has only the code: asked for the password, types it, and is in.
	const cy = await open(await ctx(), 'Cy', `${ORIGIN}/room?code=${CODE}&bot=1`);
	await until('Cy is asked for the password', async () =>
		(await text(cy)).includes('This table is private')
	);
	await cy.type('#table-password', PASSWORD);
	await click(cy, 'Join');
	await until('Cy is seated', async () => (await state(cy))?.seat === 2);
	log('Cy, with just the code, was asked for the password and got in');

	// 2. Mallory sits down; the host removes her; a reload doesn't help.
	const mallory = await open(await ctx(), 'Mallory', `${ORIGIN}/room?code=${CODE}&bot=1${hash}`);
	await until('Mallory is seated', async () => (await state(mallory))?.seat === 3);
	await until('the host sees Mallory', async () =>
		(await state(host))?.players.some((p) => p.name === 'Mallory')
	);
	await click(host, 'Remove Mallory');
	await until('the host confirms', async () => click(host, 'Remove'));
	await until('Mallory is told', async () => (await state(mallory))?.refusal === 'removed');
	await until('her seat is free', async () => (await state(host))?.players.length === 3);
	await mallory.reload();
	await until(
		'Mallory is refused again',
		async () => (await state(mallory))?.refusal === 'removed'
	);
	if (!(await text(mallory)).includes('You were removed')) throw new Error('no "removed" page');
	log('the host removed Mallory; reloading the page did not get her back in');

	// 3. Di hides her address. Her page doesn't play by itself, and she never moves.
	const di = await open(await ctx(), 'Di', `${ORIGIN}/room?code=${CODE}${hash}`, true);
	await until('Di is seated', async () => (await state(host))?.players.length === 4);

	// 4. Deal; the table soon waits on Di's pass.
	await click(host, 'Start the game');
	await until('the deal starts', async () => (await state(host))?.phase === 'playing', 20_000);
	await until('waiting on Di', async () =>
		((await state(host))?.snapshot as unknown as { waitingOn: number[] })?.waitingOn.includes(3)
	);
	log('the game started; Di never moves');

	const voters = [host, bo, cy];
	for (const [i, p] of voters.entries()) {
		await click(p, 'Players');
		await until(`voter ${i} sees Remove…`, async () => click(p, 'Remove Di…'));
		await until(`voter ${i} votes`, async () => click(p, 'Vote to remove'));
		await sleep(300);
		await p.keyboard.press('Escape');
	}
	await until('everyone sees Di voted off', async () => {
		const all = await Promise.all(voters.map(state));
		return all.every((s) => s?.snapshot?.kicked.includes(3));
	});
	log('everyone voted: Di is off the table');

	// Di's browser hands her seat over by itself and says so.
	await until('Di is told', async () => (await text(di)).includes('voted you off'), 30_000);
	await until(
		'every browser plays seat 3',
		async () => (await state(host))?.snapshot?.handedOver.includes(3) ?? false
	);
	log('Di was told, and her seat was handed to a bot every browser plays');

	const finals = await until(
		'the game ends',
		async () => {
			const all = await Promise.all(voters.map(state));
			return all.every((s) => s?.snapshot?.stage.kind === 'done') ? all : null;
		},
		240_000
	);
	const digests = new Set(finals.map((s) => s!.snapshot!.digest));
	const stage = finals[0]!.snapshot!.stage;
	log(`game over: ${digests.size} distinct digest(s), stage ${JSON.stringify(stage)}`);
	if (digests.size !== 1) throw new Error('browsers disagree about the log');
	if (stage.cheaters.length || stage.abandoned.length) throw new Error('the game ended badly');
	// (Bots answer at once: two may reach for one offer, or trade as the year closes. The engine
	// turns the later one down on every browser alike.)
	const late = /^(not_theirs|no_offer|not_yours|this phase is sealed)/;
	const rejected = finals[0]!.snapshot!.rejections.filter(
		(r) => r.seat !== 3 && !late.test(r.reason)
	);
	if (rejected.length) throw new Error(`moves refused: ${JSON.stringify(rejected)}`);

	// Di's browser only ever offered relayed addresses; Bo's offered his own.
	const cands = (p: Page) =>
		p.evaluate(() => (window as unknown as { __candidates: string[] }).__candidates);
	const diC = await cands(di);
	const boC = await cands(bo);
	log(
		`Di offered ${JSON.stringify([...new Set(diC)])}; Bo offered ${JSON.stringify([...new Set(boC)])}`
	);
	if (!diC.length || diC.some((t) => t !== 'relay')) throw new Error('Di showed her address');
	if (!boC.some((t) => t !== 'relay')) throw new Error("Bo's browser should connect directly");
});
