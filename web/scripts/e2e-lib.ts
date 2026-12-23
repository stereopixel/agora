// What every end-to-end script shares: logging and waiting, the local PeerJS server, the built
// site (`vite preview`), the API (server/), Chrome, and pages whose `/config.js` the script writes.
import { PeerServer } from 'peer';
import puppeteer, { type Browser, type BrowserContext, type Page } from 'puppeteer-core';
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import path from 'node:path';

const t0 = Date.now();
export const log = (s: string) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${s}`);
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Polls `fn` until it gives something truthy (errors count as not yet), or throws after `ms`. */
export async function until<T>(
	what: string,
	fn: () => Promise<T | false | null | undefined>,
	ms = 60_000
) {
	const start = Date.now();
	for (;;) {
		const v = await fn().catch(() => null);
		if (v) return v;
		if (Date.now() - start > ms) throw new Error(`timed out: ${what}`);
		await sleep(250);
	}
}

/** The processes a run started, stopped by {@link finish}. */
const children: ChildProcess[] = [];
let peer: { close?: () => void } | undefined;
let browser: Browser | undefined;

/** The PeerJS signaling server on `port`. */
export function startPeer(port: number) {
	peer = PeerServer({ port, path: '/' }) as unknown as { close?: () => void };
}

/** The built site on `port`, pointed at the signaling server (and the API, if any). */
export async function startWeb(port: number, env: { peer: number; api?: number }) {
	const web = spawn(
		'bunx',
		[
			'vite',
			'preview',
			'--port',
			String(port),
			'--strictPort',
			'--host',
			'127.0.0.1',
			// side-by-side runs (`E2E_SLOT`) each serve the same finished build, which none of them writes
			...(process.env.E2E_SLOT ? ['--bypass-lock'] : [])
		],
		{
			env: {
				...process.env,
				PEER_PORT: String(env.peer),
				...(env.api ? { API_PORT: String(env.api) } : {})
			},
			stdio: ['ignore', 'pipe', 'inherit']
		}
	);
	children.push(web);
	const origin = `http://127.0.0.1:${port}`;
	await until('web server', async () => (await fetch(origin)).ok, 30_000);
	return origin;
}

/** The dev relay's secret (`just turn`). */
export const TURN_SECRET = process.env.TURN_SECRET ?? 'agora-dev-turn-secret';

/**
 * The API on `port`, on the `agora_test` database, handing out credentials for the dev relay.
 * `env` adds to or overrides its settings; `onLine` gets each line it logs (else it's shown).
 */
export async function startApi(
	port: number,
	origin: string,
	env: Record<string, string>,
	onLine?: (line: string) => void
) {
	const api = spawn('bun', ['run', 'src/api.ts'], {
		cwd: path.join(import.meta.dir, '../../server'),
		env: {
			...process.env,
			NODE_ENV: 'development',
			PORT: String(port),
			DATABASE_URL: 'postgres://agora:agora@localhost:5434/agora_test',
			LOG_LEVEL: 'warn',
			PUBLIC_URL: origin,
			BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
			TURN_SECRET,
			TURN_URLS: 'turn:127.0.0.1:3478?transport=udp',
			TURN_TTL: '600',
			...env
		},
		stdio: ['ignore', onLine ? 'pipe' : 'inherit', 'inherit']
	});
	api.stdout?.on('data', (d: Buffer) => d.toString().split('\n').filter(Boolean).forEach(onLine!));
	children.push(api);
	await until('API', async () => (await fetch(`http://127.0.0.1:${port}/healthz`)).ok, 30_000);
}

/** Chrome (`CHROME`, headless unless `HEADFUL`), closed by {@link finish}. */
export async function launch(): Promise<Browser> {
	browser = await puppeteer.launch({
		executablePath: process.env.CHROME ?? 'google-chrome-stable',
		headless: !process.env.HEADFUL,
		args: [
			'--no-sandbox',
			'--disable-features=WebRtcHideLocalIpsWithMdns',
			'--autoplay-policy=no-user-gesture-required'
		]
	});
	return browser;
}

/** A new page in `ctx` whose `/config.js` is `config` (the runtime config the script picks). */
const missing = new Set<string>();
/** Throws if any page asked for a painted picture that isn't there. */
function missingArt() {
	if (missing.size) throw new Error(`pictures that don't exist: ${[...missing].join(', ')}`);
}

export async function newPage(ctx: BrowserContext, config: object, name = ''): Promise<Page> {
	const page = await ctx.newPage();
	const body = `window.__AGORA_CONFIG = ${JSON.stringify(config)};`;
	await page.setRequestInterception(true);
	page.on('request', (req) => {
		if (req.url().endsWith('/config.js'))
			void req.respond({ contentType: 'application/javascript', body });
		else void req.continue();
	});
	const who = name ? `${name}: ` : '';
	page.on('pageerror', (e) => log(`${who}page error: ${(e as Error).message}`));
	page.on('console', (m) => {
		if (m.type() === 'error' || m.type() === 'warn') {
			// a failed load says only "404": name the file
			const at = m.text().startsWith('Failed to load') ? ` ${m.location().url ?? ''}` : '';
			log(`${who}console ${m.type()}: ${m.text()}${at}`);
		}
	});
	// a picture that doesn't exist is a hole on the table: the run fails (`missingArt`)
	page.on('response', (r) => {
		const path = new URL(r.url()).pathname;
		if (r.status() === 404 && /^\/art(-sets)?\//.test(path)) missing.add(path);
	});
	return page;
}

/** What a page playing with `?bot=1` exposes (`window.__agora()`). */
export const state = <S>(p: Page) =>
	p.evaluate(() => (window as unknown as { __agora?: () => unknown }).__agora?.()) as Promise<
		S | undefined
	>;

/** Clicks the button or link whose label (aria-label or text) is `label`, or starts with it. */
export const click = (p: Page, label: string) =>
	p.evaluate((l) => {
		const all = [...document.querySelectorAll<HTMLElement>('button, a')];
		const b =
			all.find((e) => e.getAttribute('aria-label') === l || e.textContent?.trim() === l) ??
			all.find((e) => e.textContent?.trim().startsWith(l));
		if (!b) return false;
		b.click();
		return true;
	}, label);

/** Runs a script: logs PASS or the failure (then `onFail`), stops everything and exits. */
export async function run(main: () => Promise<void>, onFail?: () => Promise<void> | void) {
	let failed = false;
	try {
		await main();
		missingArt();
		log('PASS');
	} catch (e) {
		failed = true;
		log(`FAIL: ${(e as Error).stack ?? (e as Error).message}`);
		await Promise.resolve(onFail?.()).catch(() => {});
	} finally {
		await browser?.close();
		for (const c of children) c.kill();
		peer?.close?.();
		process.exit(failed ? 1 : 0);
	}
}
