// End-to-end test for the Marchwall interactive tutorial (`/tutorial?game=marchwall`): the whole match
// in a real browser, tapping what each step points at, failing on any console or page error and on
// anything lying over what is to be tapped.
import { launch, log, newPage, run, sleep, startWeb, until } from './e2e-lib.js';

// `E2E_SLOT=1`, `2`…: its own port, so runs can go side by side
const PORT = 4195 + 10 * Number(process.env.E2E_SLOT ?? 0);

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
	const origin = await startWeb(PORT, { peer: 9000 });
	const browser = await launch();
	const ctx = await browser.createBrowserContext();
	const page = await newPage(ctx, { signaling: 'self', store: false }, 'mw-tutorial');
	await page.setViewport({ width: VW, height: VH, hasTouch: VW < 600, isMobile: VW < 600 });

	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
	page.on('console', (m) => {
		if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
	});

	await page.goto(`${origin}/tutorial?game=marchwall`, { waitUntil: 'networkidle0' });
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
	/** Lays the tile, turned `turns` times, then sends it with a follower on `spot` or none. */
	const turn = async (lay: string, send: string, at: string, spot: string | null, turns = 0) => {
		await coach(lay);
		await tap(page, tut(`space:${at}`));
		for (let i = 0; i < turns; i++) await tap(page, tut('drawn-tile'));
		await coach(send);
		if (spot) await tap(page, tut(`spot:${spot}`));
		await tap(page, tut('turn-confirm'));
	};

	await coach('Welcome to Marchwall');
	await next();
	await coach('Your points');
	await tap(page, '[data-tut-back]');
	await coach('Welcome to Marchwall');
	await next();
	await coach('Your points');
	await next();
	await coach('The map');
	await next();
	log('intro and Back');
	await turn('Lay your first tile', 'Claim the road', '1,0', 'road2');
	await turn('Finish your road', 'Keep your followers', '-1,0', null);
	log('a road claimed and finished');
	await turn('Turn a tile', 'Send a knight', '0,1', 'town0', 1);
	await turn('A priory', 'Send a monk', '1,-2', 'priory');
	await turn('Close the south wall', 'Lay down a herder', '0,2', 'meadow0');
	log('a town, a priory and a field held');
	await coach('The last 5 tiles');
	await until('goals', () => page.$('[data-tut-goals]'), 10_000);
	await next();
	await turn('Finish your banner town', 'Take your 8 points', '-1,1', null);
	await turn('Finish it for yourself', 'Claim it as it closes', '2,-2', 'town0');
	await coach('You win, 25 to 8');
	await next();
	await until('tutorial complete', () => page.$('[data-tut-complete]'), 40_000).catch((e) =>
		stuck(page, e)
	);
	log('the final count, and the tutorial is complete');

	if (errors.length) throw new Error(`Browser errors:\n${errors.join('\n')}`);
	await ctx.close();
	await browser.close();
}

run(main);
