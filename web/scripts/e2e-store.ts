// End to end for looks, accounts, purchases and badges, relayed through TURN only.
//
// The real API (server/, on the agora_test database) and real Chrome browsers, 4 seats at Hearts
// with `relayOnly` on, so every connection goes through coturn with /api/turn's credentials.
//
// Sales open (default, STORE=true on the API and in /config.js):
//   1. a player signs in with the code emailed to them (read from the API's log),
//   2. a signed Polar `order.paid` webhook buys them a *pack*,
//   3. they pick the pack's card back and table in the lobby; a guest forces the same paid back
//      without owning it,
//   4. every browser must show the buyer's back and table, and the guest's default back.
//
// Sales closed (`--closed`, STORE=false everywhere):
//   1. /store, /account and the API's account routes don't exist (404),
//   2. the creator picks a free table and a guest a free back in the lobby picker,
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

/** What a page shows: the table's colour and each opponent's card back colour, computed. */
const shows = (p: Page) =>
	p.evaluate(() => {
		const surface = document.querySelector('.table-surface');
		const backs: Record<number, string> = {};
		for (const el of document.querySelectorAll<HTMLElement>('.mini-fan[data-seat]'))
			backs[Number(el.dataset.seat)] = getComputedStyle(el).getPropertyValue('--back-a').trim();
		return {
			table: surface ? getComputedStyle(surface).getPropertyValue('--table').trim() : null,
			backs,
			text: document.body.innerText
		};
	});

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
					(v) => localStorage.setItem('agora.look.hearts', v),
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
		/** What every browser must show: the table colour, and seat → card back colour. */
		let want: { table: string; backs: Record<number, string> };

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
			buyer = await open(contexts[0], `${ORIGIN}/room?code=${CODE}&host=1&bot=1&targetScore=26`);
			guestLooks = [undefined, undefined, { cardBack: 'hearts-back-graphite' }, undefined];
			want = { table: '#1f2b4a', backs: { 0: '#4f46e5', 2: '#4a505b' } };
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

			// 2. Buy a pack (Polar's webhook, signed).
			const paid = await webhook('order.paid', {
				id: `ord_${randomBytes(4).toString('hex')}`,
				status: 'paid',
				total_amount: 399,
				currency: 'eur',
				product_id: 'prod_e2e',
				product: { id: 'prod_e2e', metadata: { item: 'hearts-pack-hearth' } },
				customer: { external_id: userId },
				metadata: {}
			});
			if (paid.outcome !== 'applied') throw new Error(`webhook: ${paid.outcome}`);
			await buyer.reload();
			await until('the purchase shows', () =>
				buyer.evaluate(() => document.body.innerText.includes('Hearth pack'))
			);
			log('order.paid applied; the account owns the Hearth pack');
			await buyer.goto(`${ORIGIN}/room?code=${CODE}&host=1&bot=1&targetScore=26`);
			// Seat 3 forces the pack's back without owning it.
			guestLooks = [undefined, undefined, undefined, { cardBack: 'hearts-back-ember' }];
			want = { table: '#5a1f2a', backs: { 0: '#d4552f', 3: '#4f46e5' } };
		}

		// 3. The creator picks in the lobby's look picker.
		const pages = [buyer];
		await until('host lobby', async () => (await state(buyer))?.phase === 'lobby');
		const pick = async (p: Page, name: string) => {
			const clicked = await p.evaluate((n) => {
				const b = [...document.querySelectorAll('dialog button')].find((x) =>
					x.textContent?.trim().startsWith(n)
				) as HTMLButtonElement | undefined;
				b?.click();
				return !!b;
			}, name);
			if (!clicked) throw new Error(`no "${name}" in the look picker`);
		};
		await buyer.evaluate(() =>
			[...document.querySelectorAll('button')]
				.find((b) => b.textContent?.includes('Your look'))
				?.click()
		);
		await buyer.waitForSelector('dialog[open]');
		if (CLOSED) {
			await pick(buyer, 'Midnight');
			const offered = await buyer.evaluate(() => document.querySelector('dialog')!.innerText);
			if (/Ember|Claret|Get more looks/.test(offered))
				throw new Error('the picker offers paid skins with sales closed');
		} else {
			await pick(buyer, 'Ember');
			await pick(buyer, 'Claret');
		}
		await buyer.keyboard.press('Escape');
		log(
			`creator picked ${CLOSED ? 'the free Midnight table' : 'the Hearth pack’s back and table'}`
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
					JSON.stringify(b) !==
					JSON.stringify([{ items: ['hearts-pack-hearth'] }, null, null, null])
				)
					throw new Error(`seat ${i} sees badges ${JSON.stringify(b)}`);
			}
		}
		await until(
			'every browser shows the looks',
			async () => {
				for (const [i, p] of pages.entries()) {
					const s = await shows(p);
					if (s.table !== want.table) return false;
					for (const [seat, colour] of Object.entries(want.backs))
						if (Number(seat) !== i && s.backs[Number(seat)] !== colour) return false;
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
				? 'every browser shows the creator’s free table and the guest’s free back'
				: 'every browser shows the bought back and table; the forced paid back shows the default'
		);
		await until('play goes on through the relay', async () =>
			(await Promise.all(pages.map(state))).every((s) => (s?.snapshot?.logLen ?? 0) > 30)
		);
	},
	() => log(`API log tail:\n${apiLog.slice(-8).join('\n')}`)
);
