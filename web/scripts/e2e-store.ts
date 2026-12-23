// End to end for looks, accounts, purchases and badges, relayed through TURN only.
//
// The real API (server/, on the agora_test database) and real Chrome browsers, 4 seats at Marchwall
// with `relayOnly` on, so every connection goes through coturn with /api/turn's credentials.
//
// Sales open (default, STORE=true on the API and in /config.js):
//   1. a player signs in with the code emailed to them (read from the API's log),
//   2. a signed Polar `order.paid` webhook buys them Low poly, which unlocks its tiles and its theme,
//   3. they wear only the theme (Facet) and keep the free tiles; a guest forces tiles they don't own,
//   4. every browser must show the bought theme over the free tiles, and never the forced ones.
// Sales closed (`--closed`, STORE=false everywhere):
//   1. /store, /account and the API's account routes don't exist (404),
//   2. the lobby picker offers only the free tiles and theme,
//   3. every browser shows them, and nothing about buying appears.
//
// Needs: `just db` (Postgres, migrated) and `just turn` (the dev relay), then from web/:
//   bun run build && bun scripts/e2e-store.ts [--closed]
// Env: CHROME (browser binary), HEADFUL=1 to watch.
import type { BrowserContext, Page } from 'puppeteer-core';
import { createHmac, createPrivateKey, createPublicKey, randomBytes } from 'node:crypto';
import {
	launch,
	log,
	newPage,
	run,
	startApi,
	startPeer,
	startWeb,
	state as stateOf,
	until
} from './e2e-lib.js';

const CLOSED = process.argv.includes('--closed');
const PEER_PORT = 9138;
const WEB_PORT = 4318;
const API_PORT = 4398;
const CODE = CLOSED ? 'E2ELK' : 'E2EST';
const WEBHOOK_SECRET = 'whsec-e2e';

// A fresh entitlement key for this run; the browsers trust exactly it.
const seed = randomBytes(32);
const pk = (() => {
	const key = createPrivateKey({
		key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), seed]),
		format: 'der',
		type: 'pkcs8'
	});
	const spki = createPublicKey(key).export({ format: 'der', type: 'spki' });
	return Buffer.from(spki.subarray(spki.length - 32)).toString('hex');
})();
const KEYS = [{ kid: 'e2e', pk }];

/** What the API logged (sign-in codes go there). */
const apiLog: string[] = [];

/** Signs a webhook the way Polar does (Standard Webhooks, the secret's raw bytes as the key). */
async function webhook(type: string, data: unknown) {
	const id = `msg_${randomBytes(6).toString('hex')}`;
	const ts = Math.floor(Date.now() / 1000);
	const body = JSON.stringify({ type, timestamp: new Date().toISOString(), data });
	const sig = createHmac('sha256', Buffer.from(WEBHOOK_SECRET))
		.update(`${id}.${ts}.${body}`)
		.digest('base64');
	const res = await fetch(`http://127.0.0.1:${API_PORT}/api/webhooks/polar`, {
		method: 'POST',
		headers: {
			'webhook-id': id,
			'webhook-timestamp': String(ts),
			'webhook-signature': `v1,${sig}`
		},
		body
	});
	return (await res.json()) as { outcome: string };
}

interface State {
	phase: string;
	seat: number | null;
	snapshot: { logLen: number; fingerprints: (string | null)[]; stage: { kind: string } } | null;
	badges: ({ items: string[] } | null)[];
	looks: string[][];
}

/** What a page shows: the tile sets its board draws from, and whether it wears the Facet theme. */
const FACET_BG = '#eef3f7';
const shows = (p: Page) =>
	p.evaluate((facet) => {
		const board = document.querySelector('[data-board]');
		const tiles = new Set<string>();
		for (const img of board?.querySelectorAll('img, image') ?? []) {
			const src = img.getAttribute('src') ?? img.getAttribute('href') ?? '';
			const set = /marchwall\/(storybook|lowpoly|steampunk)\//.exec(src);
			if (set) tiles.add(set[1]);
		}
		const worn = board?.closest('[style*="--bg"]')?.getAttribute('style') ?? '';
		return { tiles: [...tiles], facet: worn.includes(facet), text: document.body.innerText };
	}, FACET_BG);

await run(
	async () => {
		startPeer(PEER_PORT);
		const ORIGIN = await startWeb(WEB_PORT, { peer: PEER_PORT, api: API_PORT });
		await startApi(
			API_PORT,
			ORIGIN,
			{
				LOG_LEVEL: 'info',
				LOG_PRETTY: 'false',
				STORE: String(!CLOSED),
				EMAIL_MODE: 'log',
				POLAR_ACCESS_TOKEN: '',
				POLAR_WEBHOOK_SECRET: WEBHOOK_SECRET,
				ENTITLEMENT_KID: 'e2e',
				ENTITLEMENT_KEY: seed.toString('hex'),
				ENTITLEMENT_KEYS: JSON.stringify(KEYS)
			},
			(line) => apiLog.push(line)
		);
		const turn = (await (await fetch(`${ORIGIN}/api/turn`)).json()) as { iceServers: unknown[] };
		if (!turn.iceServers.length) throw new Error('the API hands out no relay');
		log(
			`API (sales ${CLOSED ? 'closed' : 'open'}), signaling and web are up; relay credentials issued`
		);

		const browser = await launch();
		const config = {
			signaling: 'self',
			iceServers: [],
			turn: 'api',
			relayOnly: true,
			entitlementKeys: KEYS,
			store: !CLOSED,
			// the paid rules, as after launch
			skinsOpen: false
		};
		async function open(ctx: BrowserContext, url: string, look?: unknown): Promise<Page> {
			const page = await newPage(ctx, config);
			if (look)
				await page.evaluateOnNewDocument(
					(v) => localStorage.setItem('agora.look.marchwall', v),
					JSON.stringify(look)
				);
			await page.goto(url);
			return page;
		}
		const contexts: BrowserContext[] = [];
		for (let i = 0; i < 4; i++) contexts.push(await browser.createBrowserContext());
		const state = (p: Page) => stateOf<State>(p);

		let buyer: Page;
		/** Per seat, the look each guest brings (set in its browser before it opens the table). */
		let guestLooks: (unknown | undefined)[];
		/** What every browser must show. */
		const want = { tiles: 'storybook', facet: !CLOSED };

		if (CLOSED) {
			// 1. Nothing about sales exists.
			for (const p of ['/api/me', '/api/catalog', '/api/auth/get-session']) {
				const s = (await fetch(`${ORIGIN}${p}`)).status;
				if (s !== 404) throw new Error(`${p} answered ${s}, not 404`);
			}
			const probe = await open(contexts[0], `${ORIGIN}/store`);
			await until('the store is not found', () =>
				probe.evaluate(() => document.body.innerText.includes('Nothing here'))
			);
			await probe.goto(`${ORIGIN}/account`);
			await until('the account page is not found', () =>
				probe.evaluate(() => document.body.innerText.includes('Nothing here'))
			);
			await probe.goto(ORIGIN);
			const home = await probe.evaluate(() => document.body.innerText);
			if (/\b(store|buy|sign in)\b/i.test(home)) throw new Error('the home page mentions buying');
			await probe.close();
			log('/store, /account and the account API are 404; the home page never mentions buying');
			buyer = await open(
				contexts[0],
				`${ORIGIN}/room?code=${CODE}&host=1&bot=1&game=marchwall&seats=4`
			);
			guestLooks = [undefined, undefined, undefined, undefined];
		} else {
			// 1. Sign in with an emailed code.
			const email = `e2e-${randomBytes(4).toString('hex')}@example.test`;
			buyer = await open(contexts[0], `${ORIGIN}/account`);
			await buyer.waitForSelector('input[type=email]');
			await buyer.type('input[type=email]', email);
			await buyer.click('button[type=submit]');
			const otp = await until('the sign-in code in the API log', async () => {
				for (const line of apiLog) {
					const m = line.includes(email) && line.match(/sign-in code is (\d{6})/);
					if (m) return m[1];
				}
				return null;
			});
			await buyer.waitForSelector('input[autocomplete=one-time-code]');
			await buyer.type('input[autocomplete=one-time-code]', otp);
			await buyer.click('button[type=submit]');
			await until('signed in', () =>
				buyer.evaluate(() => document.body.innerText.includes('Your account'))
			);
			const userId = await buyer.evaluate(
				async () => ((await (await fetch('/api/me')).json()) as { user: { id: string } }).user.id
			);
			log(`signed in by emailed code as ${userId}`);

			// 2. Buy a style (Polar's webhook, signed).
			const paid = await webhook('order.paid', {
				id: `ord_${randomBytes(4).toString('hex')}`,
				status: 'paid',
				total_amount: 399,
				currency: 'eur',
				product_id: 'prod_e2e',
				product: { id: 'prod_e2e', metadata: { item: 'marchwall-lowpoly' } },
				customer: { external_id: userId },
				metadata: {}
			});
			if (paid.outcome !== 'applied') throw new Error(`webhook: ${paid.outcome}`);
			await buyer.reload();
			await until('the purchase shows', () =>
				buyer.evaluate(() => document.body.innerText.includes('Low poly'))
			);
			log('order.paid applied; the account owns Marchwall Low poly');
			await buyer.goto(`${ORIGIN}/room?code=${CODE}&host=1&bot=1&game=marchwall&seats=4`);
			// Seat 3 forces Steampunk without owning it.
			guestLooks = [undefined, undefined, undefined, { style: 'marchwall-steampunk' }];
		}

		// 3. The creator picks in the lobby's look picker.
		const pages = [buyer];
		await until('host lobby', async () => (await state(buyer))?.phase === 'lobby');
		const pick = async (p: Page, name: string) => {
			const clicked = await p.evaluate((n) => {
				const b = [...document.querySelectorAll('dialog button')].find((x) =>
					x.textContent?.includes(n)
				) as HTMLButtonElement | undefined;
				b?.click();
				return !!b;
			}, name);
			if (!clicked) throw new Error(`no "${name}" in the look picker`);
		};
		await buyer.evaluate(() =>
			[...document.querySelectorAll('button')]
				.find(
					(b) =>
						b.textContent?.includes('Table and your look') || b.textContent?.includes('Your look')
				)
				?.click()
		);
		await buyer.waitForSelector('dialog[open]');
		if (CLOSED) {
			await pick(buyer, 'Storybook');
			const offered = await buyer.evaluate(() => document.querySelector('dialog')!.innerText);
			if (/Low poly|Steampunk|Facet|Brass|More looks/.test(offered))
				throw new Error('the picker offers paid skins with sales closed');
		} else {
			await pick(buyer, 'Facet');
		}
		await buyer.keyboard.press('Escape');
		log(
			`creator picked ${CLOSED ? 'the free Storybook style' : 'the paid Facet theme, keeping the free tiles'}`
		);

		for (let i = 1; i < 4; i++) {
			pages.push(await open(contexts[i], `${ORIGIN}/room?code=${CODE}&bot=1`, guestLooks[i]));
			await until(`guest ${i} seated (relayed)`, async () => (await state(pages[i]))?.seat === i);
		}
		log('everyone seated through the relay');
		await buyer.evaluate(() =>
			[...document.querySelectorAll('button')]
				.find((b) => b.textContent?.includes('Start the game'))
				?.click()
		);
		const joined = (s?: State) => s?.snapshot?.fingerprints.every((f) => typeof f === 'string');
		await until('every seat joined', async () =>
			(await Promise.all(pages.map(state))).every(joined)
		);

		// 4. Every browser shows the same looks, from the signed log.
		if (!CLOSED) {
			for (const [i, p] of pages.entries()) {
				const b = (await state(p))!.badges;
				if (
					JSON.stringify(b) !== JSON.stringify([{ items: ['marchwall-lowpoly'] }, null, null, null])
				)
					throw new Error(`seat ${i} sees badges ${JSON.stringify(b)}`);
			}
		}
		await until(
			'every browser shows the looks',
			async () => {
				for (const p of pages) {
					const s = await shows(p);
					if (s.tiles.join() !== want.tiles || s.facet !== want.facet) return false;
					if (CLOSED && /\b(store|buy)\b/i.test(s.text))
						throw new Error('the table mentions buying');
				}
				return true;
			},
			20_000
		).catch(async (e) => {
			for (const [i, p] of pages.entries())
				log(`seat ${i} shows ${JSON.stringify({ ...(await shows(p)), text: undefined })}`);
			throw e;
		});
		log(
			CLOSED
				? 'every browser shows the free tiles and theme'
				: 'every browser shows the bought theme over the free tiles; the forced tiles never show'
		);
		await until('play goes on through the relay', async () =>
			(await Promise.all(pages.map(state))).every((s) => (s?.snapshot?.logLen ?? 0) > 30)
		);
	},
	() => log(`API log tail:\n${apiLog.slice(-8).join('\n')}`)
);
