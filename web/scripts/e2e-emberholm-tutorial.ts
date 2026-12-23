// End-to-end test for the Emberholm interactive tutorial (`/tutorial?game=emberholm`).
// Walks through every explain step, strict action step, scripted bot turn, trade offer,
// harbour bank trade, dev card modal, Goal Tracker, and final TutorialComplete screen,
// failing on any console or page error.
import { launch, log, newPage, run, sleep, startWeb, until } from './e2e-lib.js';

// `E2E_SLOT=1`, `2`…: its own port, so runs can go side by side
const PORT = 4196 + 10 * Number(process.env.E2E_SLOT ?? 0);

/** `SHOTS=<dir>`: a picture before each tap. `VIEW=390x844`: another window size. */
const SHOTS = process.env.SHOTS;
const [VW, VH] = (process.env.VIEW ?? '1280x800').split('x').map(Number);
let shot = 0;

async function clickVisible(page: import('puppeteer-core').Page, selector: string) {
	let prev: { x: number; y: number; width: number; height: number } | null = null;
	const box = await until(
		`stable visible ${selector}`,
		async () => {
			const els = await page.$$(selector);
			for (const el of els) {
				// a button that can't act yet (a story still playing) isn't there to press
				if (await el.evaluate((n) => n.getAttribute('aria-disabled') === 'true')) continue;
				const b = await el.boundingBox();
				// Vertical/horizontal SVG <line> elements have width=0 or height=0.
				if (!b || (b.width <= 0 && b.height <= 0)) continue;
				const same =
					prev &&
					Math.abs(prev.x - b.x) < 1 &&
					Math.abs(prev.y - b.y) < 1 &&
					Math.abs(prev.width - b.width) < 1 &&
					Math.abs(prev.height - b.height) < 1;
				prev = b;
				if (same) return b;
				return null;
			}
			return null;
		},
		30_000
	);
	let at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	if (SHOTS) {
		await sleep(400);
		await page.screenshot({ path: `${SHOTS}/${String(++shot).padStart(2, '0')}.png` });
	}
	// nothing lies over it: the card sits beside what it asks for, and a row below the sheet's fold
	// is scrolled into view
	await until(
		`${selector} in the clear`,
		async () => {
			for (const el of await page.$$(selector)) {
				const b = await el.boundingBox();
				if (!b || (b.width <= 0 && b.height <= 0)) continue;
				at = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
				return page.evaluate(
					(p, sel) => {
						const top = document.elementFromPoint(p.x, p.y);
						if (/tut-|act:|prompt-|dev:|play-/.test(sel)) return !!top?.closest(sel);
						return !!top && !top.closest('[data-tut-coach], [data-region="bar"], [data-tut-goals]');
					},
					at,
					selector
				);
			}
			return false;
		},
		5_000
	);
	await page.mouse.click(at.x, at.y);
}

/** Click a DOM button directly (useful inside a scrolling panel like the trade form). */
async function scrollAndClick(page: import('puppeteer-core').Page, selector: string) {
	await until(
		`exists ${selector}`,
		async () => {
			const el = await page.$(selector);
			if (!el) return false;
			return await el.evaluate((n) => {
				const r = n.getBoundingClientRect();
				return r.width > 0 && r.height > 0 && !(n as HTMLButtonElement).disabled;
			});
		},
		30_000
	);
	await page.evaluate((sel) => {
		const el = document.querySelector<HTMLElement>(sel);
		if (!el) throw new Error(`missing ${sel}`);
		el.scrollIntoView({ block: 'center', behavior: 'instant' });
		el.click();
	}, selector);
}

async function main() {
	const origin = await startWeb(PORT, { peer: 9001 });
	const browser = await launch();
	const ctx = await browser.createBrowserContext();
	const page = await newPage(ctx, { signaling: 'self', store: false }, 'eh-tutorial');
	await page.setViewport({ width: VW, height: VH, hasTouch: VW < 600, isMobile: VW < 600 });

	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
	page.on('console', (m) => {
		if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
	});

	log('opening /tutorial?game=emberholm');
	await page.goto(`${origin}/tutorial?game=emberholm`, { waitUntil: 'networkidle0' });

	await until('welcome card', () => page.$('[data-tut-coach]'), 40_000);
	log('tutorial loaded');

	const next = async () => {
		await clickVisible(page, '[data-tut-next]');
		await sleep(150);
	};

	// Intro (3 explain steps) + verify Back button
	await next(); // Welcome -> Your status
	await clickVisible(page, '[data-tut-back]'); // Back -> Welcome
	await next(); // Welcome -> Your status
	await next(); // Your status -> Your rivals
	await next(); // Your rivals -> Open 1st settlement
	log('intro + Back verified');

	// Opening 1: corner 41 + side 60 + confirm
	await clickVisible(page, '[data-tut="corner:41"]');
	await clickVisible(page, '[data-tut="side:60"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	log('Opening 1st settlement placed');

	// Wait for Ada & Ben (4 bot moves) -> Opening 2: corner 12 + side 12 + confirm
	await clickVisible(page, '[data-tut="corner:12"]');
	await clickVisible(page, '[data-tut="side:12"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	log('Opening 2nd settlement placed');

	// Turn 1: Roll 6 -> Ada offers 1G for 1W -> Accept -> Road s13 -> End
	await clickVisible(page, '[data-tut="prompt-roll"]');
	await clickVisible(page, '[data-tut="offer-accept"]');
	await clickVisible(page, '[data-tut="act:road"]');
	await clickVisible(page, '[data-tut="side:13"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	await clickVisible(page, '[data-tut="prompt-end"]');
	log('Turn 1 complete');

	// Turn 2: Roll 7 -> Robber hex 13 -> Settlement c13 -> End
	await clickVisible(page, '[data-tut="prompt-roll"]');
	await clickVisible(page, '[data-tut="hex:13"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	await clickVisible(page, '[data-tut="act:settlement"]');
	await clickVisible(page, '[data-tut="corner:13"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	await clickVisible(page, '[data-tut="prompt-end"]');
	log('Turn 2 complete (Robber + 3rd Settlement)');

	// Turn 3: Roll 6 -> City c41 -> End
	await clickVisible(page, '[data-tut="prompt-roll"]');
	await clickVisible(page, '[data-tut="act:city"]');
	await clickVisible(page, '[data-tut="corner:41"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	await clickVisible(page, '[data-tut="prompt-end"]');
	log('Turn 3 complete (1st City)');

	// Turn 4: Roll 10 -> City c12 -> Buy Dev (Trailblazers) -> End
	await clickVisible(page, '[data-tut="prompt-roll"]');
	await clickVisible(page, '[data-tut="act:city"]');
	await clickVisible(page, '[data-tut="corner:12"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	await clickVisible(page, '[data-tut="act:card"]');
	await clickVisible(page, '[data-tut="prompt-end"]');
	log('Turn 4 complete (2nd City + Trailblazers bought)');

	// Turn 5: Goal Tracker intro explain step
	await until('goal tracker', () => page.$('[data-tut-goals]'), 40_000);
	log('GoalTracker visible');
	await next();

	// Turn 5: Roll 6 -> Road s11 -> Play Trailblazers -> Free roads s6, s0 -> Settlement c3 -> End
	await clickVisible(page, '[data-tut="prompt-roll"]');
	await clickVisible(page, '[data-tut="act:road"]');
	await clickVisible(page, '[data-tut="side:11"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	await clickVisible(page, '[data-tut="dev:trailblazers"]');
	await clickVisible(page, '[data-tut="play-card"]');
	await clickVisible(page, '[data-tut="side:6"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	await clickVisible(page, '[data-tut="side:0"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	await clickVisible(page, '[data-tut="act:settlement"]');
	await clickVisible(page, '[data-tut="corner:3"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	await clickVisible(page, '[data-tut="prompt-end"]');
	log('Turn 5 complete (Longest Road + 2:1 Lumber Harbour)');

	// Turn 6: Roll 6 -> City c13 -> Bank -> 2:1 Lumber -> Grain -> Buy Relic -> Win!
	await clickVisible(page, '[data-tut="prompt-roll"]');
	await clickVisible(page, '[data-tut="act:city"]');
	await clickVisible(page, '[data-tut="corner:13"]');
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	await clickVisible(page, '[data-tut="act:bank"]');
	await scrollAndClick(page, '[data-tut="bank-give:0"]');
	await scrollAndClick(page, '[data-tut="bank-take:3"]');
	await scrollAndClick(page, '[data-tut="bank-confirm"]');
	await clickVisible(page, '[data-tut="act:card"]');
	await clickVisible(page, '[data-tut="prompt-win"]');
	log('Turn 6 complete (10 VP victory claimed!)');

	// Outro explain step -> Finish tutorial -> TutorialComplete modal
	await until('outro next button', () => page.$('[data-tut-next]'), 40_000);
	await next();
	await until('complete modal', () => page.$('[data-tut-complete]'), 10_000);
	log('TutorialComplete modal reached!');

	if (errors.length) {
		throw new Error(`Browser errors during Emberholm tutorial:\n${errors.join('\n')}`);
	}

	await ctx.close();
	await browser.close();
}

run(main);
