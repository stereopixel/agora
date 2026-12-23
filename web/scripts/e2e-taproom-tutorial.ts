// End-to-end test for the Taproom interactive tutorial (`/tutorial?game=taproom`): all 3 evenings
// in a real browser, tapping what each step points at, failing on any console or page error and on
// anything lying over what is to be tapped.
import { launch, log, newPage, run, sleep, startWeb, until } from './e2e-lib.js';

// `E2E_SLOT=1`, `2`…: its own port, so runs can go side by side
const PORT = 4198 + 10 * Number(process.env.E2E_SLOT ?? 0);

/** `SHOTS=<dir>`: a picture before each tap. `VIEW=390x844`: another window size. */
const SHOTS = process.env.SHOTS;
const [VW, VH] = (process.env.VIEW ?? '1280x800').split('x').map(Number);
let shot = 0;

type Page = import('puppeteer-core').Page;

/** Where `selector` can be tapped: on screen, enabled, and with nothing lying over it. */
const spot = (page: Page, selector: string) =>
	page.evaluate((sel) => {
		for (const el of document.querySelectorAll<HTMLElement>(sel)) {
			if (el.getAttribute('aria-disabled') === 'true' || (el as HTMLButtonElement).disabled)
				continue;
			const r = el.getBoundingClientRect();
			if (r.width <= 0 || r.height <= 0) continue;
			const p = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
			if (document.elementFromPoint(p.x, p.y)?.closest(sel) === el) return p;
		}
		return null;
	}, selector);

async function tap(page: Page, selector: string) {
	let prev: { x: number; y: number } | null = null;
	const at = await until(
		`${selector} still and in the clear`,
		async () => {
			const p = await spot(page, selector);
			const same = p && prev && Math.abs(prev.x - p.x) < 1 && Math.abs(prev.y - p.y) < 1;
			prev = p;
			return same ? p : null;
		},
		30_000
	).catch((e) => stuck(page, e));
	if (SHOTS) {
		await sleep(400);
		await page.screenshot({ path: `${SHOTS}/${String(++shot).padStart(2, '0')}.png` });
	}
	await page.mouse.click(at.x, at.y);
	await sleep(120);
}

const tut = (id: string) => `[data-tut="${id}"]`;

/** Says what was on the screen when a wait gave up, then fails. */
async function stuck(page: Page, e: unknown): Promise<never> {
	const seen = await page.evaluate(() =>
		['[data-tut-coach]', '[data-tut="turn-bar"], .bar', '[data-toast], [role="status"]'].map((s) =>
			[...document.querySelectorAll<HTMLElement>(s)].map((x) => x.innerText).join(' | ')
		)
	);
	log(`stuck with: ${JSON.stringify(seen)}`);
	if (SHOTS) await page.screenshot({ path: `${SHOTS}/stuck.png` });
	throw e;
}

async function main() {
	const origin = await startWeb(PORT, { peer: 9001 });
	const browser = await launch();
	const ctx = await browser.createBrowserContext();
	const page = await newPage(ctx, { signaling: 'self', store: false }, 'tp-tutorial');
	await page.setViewport({ width: VW, height: VH, hasTouch: VW < 600, isMobile: VW < 600 });

	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
	page.on('console', (m) => {
		if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
	});

	await page.goto(`${origin}/tutorial?game=taproom`, { waitUntil: 'networkidle0' });
	const coach = (text: string) =>
		until(
			`coach "${text}"`,
			() =>
				page
					.$$eval('[data-tut-coach]', (els) => els.map((e) => e.textContent ?? '').join(' '))
					.then((t) => t.includes(text)),
			40_000
		).catch((e) => stuck(page, e));
	const next = () => tap(page, '[data-tut-next]');
	/** What a step points at, then the bar's confirm. */
	const pay = async (id: string) => {
		await tap(page, tut(id));
		await tap(page, tut('prompt-confirm'));
	};
	const draft = async () => {
		// a die is only a button on your turn: until then it is there to be read
		await tap(page, `button${tut('coaster:0')}`);
		await tap(page, tut('prompt-confirm'));
	};
	const place = async (value: number, id: string) => {
		await tap(page, `button[aria-label="A ${value} to place"]`);
		await tap(page, tut(id));
	};

	await coach('Welcome to Taproom');
	await next();
	await tap(page, '[data-tut-back]');
	await next();
	await coach('Your guests');
	await next();
	await coach('What you hold');
	await next();
	log('intro and Back');

	await coach('Keep these guests');
	await tap(page, tut('keep'));
	for (const t of ['Take the 1', 'Take the 6', 'Take the 5', 'Take the last die']) {
		await coach(t);
		await draft();
	}
	await coach('Serve two guests');
	await place(2, 'table:0');
	await place(2, 'table:1');
	await coach('Brew some Beer');
	await place(1, 'tile:brewer');
	await place(6, 'tile:brewer');
	await coach('Send the Monk');
	await place(5, 'tile:monk');
	await tap(page, tut('ready'));
	await coach('Collect all');
	await tap(page, tut('collect'));
	await coach('Buy a Dishwasher');
	await pay('tavern:dishwasher');
	await coach('Win over a guest');
	await pay('guest:117');
	await coach('Close for tonight');
	await tap(page, tut('done'));
	log('evening 1');

	await coach('The Moon’s gift');
	await pay('bonus:1');
	await coach('Your new cards are here');
	await tap(page, tut('keep'));
	await coach('Take four dice');
	for (let i = 0; i < 4; i++) await draft();
	await coach('Lift a 2 to a 3');
	await place(2, 'table:0');
	await coach('Place the other three');
	await place(2, 'table:1');
	await place(2, 'table:2');
	await place(1, 'tile:brewer');
	await tap(page, tut('ready'));
	await coach('Collect all');
	await tap(page, tut('collect'));
	await coach('Improve the Safe');
	await pay('improve:safe');
	await coach('Close for tonight');
	await tap(page, tut('done'));
	log('evening 2');

	await coach('The last evening');
	await until('goals', () => page.$('[data-tut-goals]'), 10_000);
	await pay('bonus:0');
	await coach('Your Noble is here');
	await tap(page, tut('keep'));
	await coach('Aim for 9 Beer');
	for (let i = 0; i < 4; i++) await draft();
	await coach('Place all six');
	await place(6, 'tile:brewer');
	await place(1, 'tile:brewer');
	await place(6, 'tile:brewer');
	await place(4, 'tile:barrel');
	await place(2, 'table:0');
	await place(2, 'table:2');
	await tap(page, tut('ready'));
	await coach('Collect all');
	await tap(page, tut('collect'));
	await coach('Win over a Noble');
	await pay('noble:1');
	await coach('Spend the rest');
	await pay('tavern:table');
	await coach('Close for good');
	await tap(page, tut('done'));
	await until('tutorial complete', () => page.$('[data-tut-complete]'), 40_000).catch((e) =>
		stuck(page, e)
	);
	log('evening 3, and the tutorial is complete');

	if (errors.length) throw new Error(`Browser errors:\n${errors.join('\n')}`);
	await ctx.close();
	await browser.close();
}

run(main);
