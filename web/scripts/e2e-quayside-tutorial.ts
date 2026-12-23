// End-to-end test for the Quayside interactive tutorial (`/tutorial?game=quayside`).
// Walks through every explain step, sealed deed selection, Ada's direct offer,
// making a direct tile swap to Ben, sealed building, Year 1 income, buying Ben's
// built Bakery in Year 2, final Sailmaker build, Goal Tracker, and TutorialComplete,
// failing on any console or page error.
import { launch, log, newPage, run, sleep, startWeb, until } from './e2e-lib.js';

const PORT = 4197 + 10 * Number(process.env.E2E_SLOT ?? 0);

async function clickVisible(page: import('puppeteer-core').Page, selector: string) {
	let prev: { x: number; y: number; width: number; height: number } | null = null;
	const box = await until(
		`stable visible ${selector}`,
		async () => {
			const els = await page.$$(selector);
			for (const el of els) {
				const b = await el.boundingBox();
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
		20_000
	);
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** Click a DOM button inside a scrollable rail (the offer form). */
async function scrollAndClick(page: import('puppeteer-core').Page, selector: string) {
	await until(
		`enabled ${selector}`,
		async () => {
			const el = await page.$(selector);
			if (!el) return false;
			return await el.evaluate((n) => {
				const r = n.getBoundingClientRect();
				return r.width > 0 && r.height > 0 && !(n as HTMLButtonElement).disabled;
			});
		},
		20_000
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
	const page = await newPage(ctx, { signaling: 'self', store: false }, 'qs-tutorial');
	await page.setViewport({ width: 1280, height: 800 });

	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
	page.on('console', (m) => {
		if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
	});

	log('opening /tutorial?game=quayside');
	await page.goto(`${origin}/tutorial?game=quayside`, { waitUntil: 'networkidle0' });

	await until('welcome card', () => page.$('[data-tut-coach]'), 15_000);
	log('tutorial loaded');

	/**
	 * The card never sits on what it points at (docs/ui-standard.md tenet 17): once it has settled,
	 * its box and its target's box don't meet.
	 */
	const clear = async (where: string) => {
		await sleep(450);
		const hit = await page.evaluate(() => {
			const coach = document.querySelector<HTMLElement>('[data-tut-coach]');
			const id = coach?.dataset.tutTarget;
			if (!coach || !id) return null;
			const c = coach.getBoundingClientRect();
			const t = [...document.querySelectorAll(`[data-tut="${CSS.escape(id)}"]`)]
				.map((e) => e.getBoundingClientRect())
				.find((r) => r.width > 0 || r.height > 0);
			if (!t) return null;
			const meet = c.left < t.right && c.right > t.left && c.top < t.bottom && c.bottom > t.top;
			return meet
				? {
						id,
						coach: [c.left, c.top, c.right, c.bottom].map(Math.round),
						target: [t.left, t.top, t.right, t.bottom].map(Math.round)
					}
				: null;
		});
		if (hit) throw new Error(`tutorial card covers its target at ${where}: ${JSON.stringify(hit)}`);
	};
	const next = async () => {
		await clear('an explain step');
		await clickVisible(page, '[data-tut-next]');
		await sleep(150);
	};
	const waitCoach = async (substr: string) => {
		await until(
			`coach "${substr}"`,
			() =>
				page
					.$eval('[data-tut-coach]', (el) => el.textContent ?? '')
					.then((t) => t.includes(substr)),
			15_000
		);
		// the card glides to its new place: wait until it stands still
		let last = '';
		await until(
			'coach settled',
			async () => {
				const r = await page.$eval('[data-tut-coach]', (el) => {
					const b = el.getBoundingClientRect();
					return `${Math.round(b.left)},${Math.round(b.top)},${Math.round(b.width)}`;
				});
				const same = r === last;
				last = r;
				if (!same) await sleep(120);
				return same;
			},
			5_000
		);
	};

	// Intro (4 explain steps) + verify Back button
	await next(); // Welcome -> Your purse & holdings
	await clickVisible(page, '[data-tut-back]'); // Back -> Welcome
	await next(); // Welcome -> Your purse & holdings
	await next(); // Your purse -> Year tracker
	await next(); // Year tracker -> Your rivals
	await next(); // Your rivals -> Year 1 Keep 5 deeds
	log('intro + Back verified');

	// Year 1 Keeping: Lots 16, 17, 22, 23, 24 (0-based 15, 16, 21, 22, 23) + Keep 5/5
	await clear('keeping');
	for (const lot of [15, 16, 21, 22, 23]) {
		await scrollAndClick(page, `[data-tut="deed:${lot}"]`);
	}
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	log('Year 1 deeds kept');

	// Wait for Ada & Ben to keep -> Face-up shop tiles explain step
	await next();
	log('Year 1 tiles explained');

	// Year 1 Trading: Accept Ada's offer (id 0)
	await waitCoach('Accept Ada');
	await clear('an offer to answer');
	await scrollAndClick(page, '[data-tut="offer-accept"]');
	log('Ada offer accepted');

	// Make direct offer to Ben: Lanterns (trade 2) for Bakery (trade 4)
	await scrollAndClick(page, '[data-tut="offer-to:2"]');
	await scrollAndClick(page, '[data-tut="offer-give-tile:2"]');
	await scrollAndClick(page, '[data-tut="offer-side:take"]');
	await scrollAndClick(page, '[data-tut="offer-take-tile:4"]');
	await scrollAndClick(page, '[data-tut="offer-send"]');
	log('Offer sent to Ben');

	// Wait for Ben to accept -> click Done
	await waitCoach('Finish trading');
	await clickVisible(page, '[data-tut="trading-done"]');
	log('Year 1 trading done');

	// Year 1 Building: 3 Chandlers on Lots 16-18 (15, 16, 17), 3 Bakeries on Lots 22-24 (21, 22, 23)
	await waitCoach('Build two businesses');
	await scrollAndClick(page, '[data-tut="tile:0"]');
	await clear('building');
	for (const lot of [15, 16, 17]) {
		await clickVisible(page, `[data-tut="lot:${lot}"]`);
	}
	await scrollAndClick(page, '[data-tut="tile:4"]');
	for (const lot of [21, 22, 23]) {
		await clickVisible(page, `[data-tut="lot:${lot}"]`);
	}
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	log('Year 1 shops built');
	// the payout story plays: the card steps aside to one line and the tutorial waits for its end
	await until(
		'card waiting on the story',
		() =>
			page.$eval('[data-tut-coach]', (e) => e.classList.contains('watching')).catch(() => false),
		15_000
	);
	if (await page.$('[data-tut-next]'))
		throw new Error('an explain step showed while the story played');
	log('tutorial waits for the payout story');

	// Year 1 Income explain step
	await next();
	log('Year 1 income explained');

	// Year 2 Keeping (GoalTracker now visible): Lots 19, 20, 21, 26 (18, 19, 20, 25)
	await until('goal tracker', () => page.$('[data-tut-goals]'), 15_000);
	log('GoalTracker visible');
	for (const lot of [18, 19, 20, 25]) {
		await scrollAndClick(page, `[data-tut="deed:${lot}"]`);
	}
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	log('Year 2 deeds kept');

	// Year 2 Trading: Buy Ben's built Bakery on Lot 25 (24) for 20,000 marks
	await waitCoach('Buy Ben’s built Bakery');
	const overlap = await page.evaluate(() => {
		const btn = document.querySelector('[data-tut="offer-to:2"]')?.getBoundingClientRect();
		const coach = document.querySelector('[data-tut-coach]')?.getBoundingClientRect();
		const goals = document.querySelector('[data-tut-goals]')?.getBoundingClientRect();
		const hit = (a?: DOMRect, b?: DOMRect) =>
			!!a && !!b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
		return {
			btn: btn ? { t: Math.round(btn.top), b: Math.round(btn.bottom) } : null,
			coach: coach ? { t: Math.round(coach.top), b: Math.round(coach.bottom) } : null,
			goals: goals ? { t: Math.round(goals.top), b: Math.round(goals.bottom) } : null,
			coachHitsBtn: hit(btn, coach),
			goalsHitsBtn: hit(btn, goals)
		};
	});
	log(`Year 2 layout check: ${JSON.stringify(overlap)}`);
	if (overlap.coachHitsBtn || overlap.goalsHitsBtn) {
		throw new Error(`Tutorial overlay overlaps Offer to Ben: ${JSON.stringify(overlap)}`);
	}
	await scrollAndClick(page, '[data-tut="offer-to:2"]');
	for (let i = 0; i < 4; i++) {
		await scrollAndClick(page, '[data-tut="offer-give-plus"]');
	}
	await scrollAndClick(page, '[data-tut="offer-side:take"]');
	await scrollAndClick(page, '[data-tut="offer-take-lot:24"]');
	await scrollAndClick(page, '[data-tut="offer-send"]');
	log('Offer for Lot 25 sent to Ben');

	// Wait for Ben to accept -> click Done
	await waitCoach('Wrap up trading');
	await clickVisible(page, '[data-tut="trading-done"]');
	log('Year 2 trading done');

	// Year 2 Building: 3 Sailmakers on Lots 19-21 (18, 19, 20)
	await waitCoach('Complete a 3/3 Sailmaker');
	await scrollAndClick(page, '[data-tut="tile:1"]');
	for (const lot of [18, 19, 20]) {
		await clickVisible(page, `[data-tut="lot:${lot}"]`);
	}
	await clickVisible(page, '[data-tut="prompt-confirm"]');
	log('Year 2 shops built');

	// Victory explain step (after the final year's story) -> Finish -> TutorialComplete
	await until(
		'victory card after the final story',
		() =>
			page
				.$eval('[data-tut-coach]', (el) => el.textContent ?? '')
				.then((t) => t.includes('You won')),
		90_000
	);
	await next();
	await until('complete modal', () => page.$('[data-tut-complete]'), 15_000);
	log('TutorialComplete modal shown');

	if (errors.length) {
		throw new Error(`Browser errors:\n${errors.join('\n')}`);
	}

	await ctx.close();
	await browser.close();
	log('PASS');
}

run(main);
