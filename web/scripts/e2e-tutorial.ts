// End-to-end test for the Marchwall interactive tutorial (`/tutorial?game=marchwall`).
// Walks through every explain step, strict action step, scripted bot turn, Goal Tracker,
// and final TutorialComplete screen, failing on any console or page error.
import { launch, log, newPage, run, sleep, startWeb, until } from './e2e-lib.js';

const PORT = 4195;

async function clickCenter(page: import('puppeteer-core').Page, selector: string) {
	let prev: { x: number; y: number; width: number; height: number } | null = null;
	const box = await until(
		`stable ${selector}`,
		async () => {
			const el = await page.$(selector);
			if (!el) return null;
			const b = await el.boundingBox();
			if (!b || b.width <= 0 || b.height <= 0) return null;
			const same =
				prev &&
				Math.abs(prev.x - b.x) < 1 &&
				Math.abs(prev.y - b.y) < 1 &&
				Math.abs(prev.width - b.width) < 1 &&
				Math.abs(prev.height - b.height) < 1;
			prev = b;
			return same ? b : null;
		},
		15_000
	);
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function main() {
	const origin = await startWeb(PORT, { peer: 9000 });
	const browser = await launch();
	const ctx = await browser.createBrowserContext();
	const page = await newPage(ctx, { signaling: 'self', store: false }, 'tutorial');
	await page.setViewport({ width: 1280, height: 800 });

	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
	page.on('console', (m) => {
		if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
	});

	log('opening /tutorial?game=marchwall');
	await page.goto(`${origin}/tutorial?game=marchwall`, { waitUntil: 'networkidle0' });

	// Wait for Welcome CoachCard
	await until('welcome card', () => page.$('[data-tut-coach]'), 15_000);
	log('tutorial loaded with CoachCard');

	// Helper to advance an explain step
	const next = async () => {
		await clickCenter(page, '[data-tut-next]');
		await sleep(150);
	};

	// Intro (4 explain steps: welcome, your panel, rival panel, start tile) + verify Back button
	await next(); // Welcome -> Your panel
	await clickCenter(page, '[data-tut-back]'); // Back -> Welcome
	await next(); // Welcome -> Your panel
	await next(); // Your panel -> Rival panel
	await next(); // Rival panel -> Start tile
	await next(); // Start tile -> Turn 1 place

	// Turn 1: place at (1,0), confirm, pick road:2, confirm
	await clickCenter(page, '[data-tut="space:1,0"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	await clickCenter(page, '[data-tut="spot:road2"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	log('Turn 1 complete');

	// Wait for Ada (Turn 2) -> Turn 3 place at (-1,0)
	await clickCenter(page, '[data-tut="space:-1,0"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	await clickCenter(page, '[data-tut="turn-confirm"] button'); // Skip follower
	log('Turn 3 complete (road closed)');

	// Wait for Ada (Turn 4) -> Turn 5 place at (0,1), rotate once, confirm, pick town:0, confirm
	await clickCenter(page, '[data-tut="space:0,1"]');
	await clickCenter(page, '[data-tut="drawn-tile"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	await clickCenter(page, '[data-tut="spot:town0"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	log('Turn 5 complete (banner town)');

	// Wait for Ada (Turn 6) -> Turn 7 place priory at (1,-2), confirm, pick priory, confirm
	await clickCenter(page, '[data-tut="space:1,-2"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	await clickCenter(page, '[data-tut="spot:priory"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	log('Turn 7 complete (priory)');

	// Wait for Ada (Turn 8) -> Turn 9 place at (0,2), confirm, pick meadow:0, confirm
	await clickCenter(page, '[data-tut="space:0,2"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	await clickCenter(page, '[data-tut="spot:meadow0"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	log('Turn 9 complete (herder)');

	// Finale intro explain step + Goal Tracker visible + tiles-left highlighted
	await until('goal tracker', () => page.$('[data-tut-goals]'), 15_000);
	await until('tiles-left badge', () => page.$('[data-tut="tiles-left"]'), 5_000);
	log('GoalTracker & tiles-left visible');
	await next();

	// Wait for Ada (Turn 10) -> Turn 11 place at (-1,1), confirm, skip
	await clickCenter(page, '[data-tut="space:-1,1"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	log('Turn 11 complete (banner town scored)');

	// Wait for Ada (Turn 12) -> Turn 13 place at (2,-2), confirm, pick town:0, confirm
	await clickCenter(page, '[data-tut="space:2,-2"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	await clickCenter(page, '[data-tut="spot:town0"]');
	await clickCenter(page, '[data-tut="turn-confirm"] button');
	log('Turn 13 complete (quick town scored)');

	// Wait for Ada's final tile + outro explain step
	await until('outro next button', () => page.$('[data-tut-next]'), 20_000);
	await next();

	// TutorialComplete dialog should now appear
	await until('tutorial complete dialog', () => page.$('[data-tut-complete]'), 15_000);
	log('TutorialComplete screen rendered');

	if (errors.length) {
		throw new Error(`Browser errors:\n${errors.join('\n')}`);
	}
	log('E2E tutorial passed with 0 errors!');
}

run(main);
