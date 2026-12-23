// End-to-end test for the Driftwake interactive tutorial (`/tutorial?game=driftwake`): the whole race
// in a real browser, tapping what each step points at, failing on any console or page error and on
// anything lying over what is to be tapped.
import { launch, log, newPage, run, sleep, startWeb, until } from './e2e-lib.js';

// `E2E_SLOT=1`, `2`…: its own port, so runs can go side by side
const PORT = 4197 + 10 * Number(process.env.E2E_SLOT ?? 0);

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
	const page = await newPage(ctx, { signaling: 'self', store: false }, 'dw-tutorial');
	await page.setViewport({ width: VW, height: VH, hasTouch: VW < 600, isMobile: VW < 600 });

	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
	page.on('console', (m) => {
		if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
	});

	await page.goto(`${origin}/tutorial?game=driftwake`, { waitUntil: 'networkidle0' });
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
	/** Taps each target in turn; a card already waiting for its confirm gets it. */
	const does = async (title: string, ...ids: string[]) => {
		await coach(title);
		for (const id of ids) await tap(page, tut(id));
	};
	const play = (title: string, face: number) => does(title, `card-${face}`, 'confirm');

	await coach('Welcome to Driftwake');
	await next();
	await coach('Your hand');
	await next();
	await tap(page, '[data-tut-back]');
	await coach('Your hand');
	await next();
	await does('Keep two objectives', 'choice-drop-152', 'confirm');
	await coach('Contracts');
	await next();
	log('intro, Back and objectives');

	await does('Take Flare Escape alone', 'contract-0', 'btn-solo');
	await coach('Actions and hazard');
	await next();
	await play('Play a Reactor', 0);
	await play('And the other', 0);
	await play('Play the Thruster', 1);
	await play('Play a Shield', 2);
	await play('Play the second Shield', 2);
	await does('Finish', 'btn-done');
	await does('Buy a ship part', 'armory-0', 'btn-buyShipPart');
	await does('Hire Hob Darrow', 'crew-104', 'btn-buyCrew');
	await does('Done buying', 'btn-done');
	await does('Claim Lone Rescuer', 'choice-claim', 'confirm');
	log('turn 1, alone');

	await does('Agree to Ada', 'btn-accept');
	await play('Play your Reactor', 0);
	await play('Play Damage 1', 3);
	await play('And another', 3);
	await does('Collect your share', 'btn-done');
	log("turn 2, on Ada's terms");

	await coach('Lead one with both');
	await until('goals', () => page.$('[data-tut-goals]'), 10_000);
	await does('Lead one with both', 'contract-2', 'btn-negotiate');
	await does('Share out the pay', 'terms-cell-1-bonus', 'terms-ally-2', 'send-propose');
	await does('Launch', 'btn-launch');
	await play('A free Shield', 2);
	await does('Play Hob Darrow', 'card-104', 'choice-play-alt', 'confirm');
	await does('Leave the rest to them', 'btn-done');
	await does('Skip the Armory', 'btn-done');
	await does('Claim Grand Fleet', 'choice-claim', 'confirm');
	await coach('You win, 5 to 0');
	await next();
	await until('tutorial complete', () => page.$('[data-tut-complete]'), 40_000).catch((e) =>
		stuck(page, e)
	);
	log('turn 4, and the tutorial is complete');

	if (errors.length) throw new Error(`Browser errors:\n${errors.join('\n')}`);
	await ctx.close();
	await browser.close();
}

run(main);
