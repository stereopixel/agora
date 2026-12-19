// End-to-end test for the Taproom interactive tutorial (`/tutorial?game=taproom`).
// Plays all 3 evenings in a real headless browser: HUD intro + Back, Keep, 4-round coaster
// drafts, dice placement (including Dishwasher +1 pip lift), Serve collection, buying
// Dishwasher & Table, recruiting Guest + Monastery bonus, flipping Safe (+10 VP Noble),
// recruiting a Noble for 9 Beer, Goal Tracker non-overlap check, and TutorialComplete.
import { launch, log, newPage, run, sleep, startWeb, until } from './e2e-lib.js';

const PORT = 4198;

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

/** Click a button matching `selector` (or an enabled child button inside it). */
async function clickAction(page: import('puppeteer-core').Page, selector: string) {
	await until(
		`clickable ${selector}`,
		async () => {
			return await page.evaluate((sel) => {
				const el = document.querySelector<HTMLElement>(sel);
				if (!el) return false;
				const btn =
					el.tagName === 'BUTTON'
						? (el as HTMLButtonElement)
						: el.querySelector<HTMLButtonElement>('button:not(:disabled)');
				if (!btn || btn.disabled) return false;
				const r = btn.getBoundingClientRect();
				return r.width > 0 && r.height > 0;
			}, selector);
		},
		20_000
	);
	await page.evaluate((sel) => {
		const el = document.querySelector<HTMLElement>(sel);
		if (!el) throw new Error(`missing ${sel}`);
		const btn =
			el.tagName === 'BUTTON'
				? (el as HTMLButtonElement)
				: el.querySelector<HTMLButtonElement>('button:not(:disabled)');
		if (!btn) throw new Error(`no enabled button in ${sel}`);
		btn.scrollIntoView({ block: 'center', behavior: 'instant' });
		btn.click();
	}, selector);
}

/** Click a loose die in the tray showing `value`, then click the target space (`table:i` or `tile:...`). */
async function placeDie(page: import('puppeteer-core').Page, value: number, targetTut: string) {
	await until(
		`loose die ${value}`,
		() =>
			page.evaluate((v) => {
				const btns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tut^="die:"]'));
				return btns.some(
					(b) => !b.disabled && (b.getAttribute('aria-label') ?? '').includes(`Die showing ${v}`)
				);
			}, value),
		20_000
	);
	await page.evaluate((v) => {
		const btns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tut^="die:"]'));
		const btn = btns.find(
			(b) => !b.disabled && (b.getAttribute('aria-label') ?? '').includes(`Die showing ${v}`)
		);
		if (!btn) throw new Error(`missing loose die ${v}`);
		btn.click();
	}, value);
	await sleep(80);
	await clickAction(page, `[data-tut="${targetTut}"]`);
	await sleep(100);
}

/** Collect all currently placed dice on the board during Serve. */
async function collectAllPlaced(page: import('puppeteer-core').Page, expectedCount: number) {
	for (let i = 0; i < expectedCount; i++) {
		await until(
			`placed die #${i + 1}`,
			() =>
				page.evaluate(
					() => !!document.querySelector<HTMLButtonElement>('[data-tut] button.take:not(:disabled)')
				),
			20_000
		);
		await page.evaluate(() => {
			const btn = document.querySelector<HTMLButtonElement>(
				'[data-tut] button.take:not(:disabled)'
			);
			if (!btn) throw new Error('missing placed die take button');
			btn.scrollIntoView({ block: 'center', behavior: 'instant' });
			btn.click();
		});
		await sleep(100);
	}
}

async function main() {
	const origin = await startWeb(PORT, { peer: 9001 });
	const browser = await launch();
	const ctx = await browser.createBrowserContext();
	const page = await newPage(ctx, { signaling: 'self', store: false }, 'tp-tutorial');
	await page.setViewport({ width: 1280, height: 800 });

	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
	page.on('console', (m) => {
		if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
	});

	log('opening /tutorial?game=taproom');
	await page.goto(`${origin}/tutorial?game=taproom`, { waitUntil: 'networkidle0' });

	await until('welcome card', () => page.$('[data-tut-coach]'), 15_000);
	log('tutorial loaded with CoachCard');

	const next = async () => {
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
			20_000
		);
	};

	const draftFour = async () => {
		for (let r = 0; r < 4; r++) {
			await clickAction(page, '[data-tut="coaster:0"]');
			await sleep(80);
			await clickAction(page, '[data-tut="prompt-confirm"]');
			await sleep(750); // wait for Ada's 550ms bot pick + coaster swap
		}
	};

	// Intro (4 explain steps) + verify Back button
	await next(); // Welcome -> The Market
	await clickVisible(page, '[data-tut-back]'); // Back -> Welcome
	await next(); // Welcome -> The Market
	await next(); // The Market -> Your Tavern Board
	await next(); // Your Tavern Board -> Your Mat, Track & Rival
	await next(); // -> Evening 1 Keep
	log('intro + Back verified');

	// === EVENING 1 ===
	await waitCoach('Keep your opening draw');
	await clickAction(page, '[data-tut="keep"]');
	await waitCoach('Draft a 1 for your Brewer');
	await draftFour();

	await waitCoach('Serve your two 2-Thaler Regulars');
	await placeDie(page, 2, 'table:0');
	await placeDie(page, 2, 'table:1');

	await waitCoach('Load the Brewer');
	await placeDie(page, 1, 'tile:brewer');
	await placeDie(page, 6, 'tile:brewer');

	await waitCoach('Place your 5 on the Monk');
	await placeDie(page, 5, 'tile:monk');

	await waitCoach('Lock in your plan');
	await clickAction(page, '[data-tut="ready"]');

	await waitCoach('Collect all 5 dice');
	await collectAllPlaced(page, 5);

	await waitCoach('Buy a Dishwasher');
	await clickAction(page, '[data-tut="tavern:dishwasher"]');
	await clickAction(page, '[data-tut="prompt-confirm"]');

	await waitCoach('Recruit a Guest for 4 Beer');
	await clickAction(page, '[data-tut="guest:117"]');
	await clickAction(page, '[data-tut="prompt-confirm"]');

	await waitCoach('End Evening 1');
	await clickAction(page, '[data-tut="done"]');
	log('Evening 1 complete');

	// === EVENING 2 ===
	await waitCoach('Evening 2 Moon Bonus');
	await clickAction(page, '[data-tut="bonus:1"]');

	await waitCoach('See your new cards arrive');
	await clickAction(page, '[data-tut="keep"]');

	await waitCoach('Draft a 2');
	await draftFour();

	await waitCoach('Boost a 2 with your Dishwasher');
	await placeDie(page, 2, 'table:0');

	await waitCoach('Place your other 3 dice');
	await placeDie(page, 2, 'table:1');
	await placeDie(page, 2, 'table:2');
	await placeDie(page, 1, 'tile:brewer');

	await waitCoach('Ready for Evening 2 Serve');
	await clickAction(page, '[data-tut="ready"]');

	// Ada serves first in Evening 2 (6 bot moves × 550ms)
	await waitCoach('Collect your Evening 2 dice');
	await collectAllPlaced(page, 4);

	await waitCoach('Flip your Safe tile');
	await clickAction(page, '[data-tut="tile:safe"]');
	await clickAction(page, '[data-tut="prompt-confirm"]');

	await waitCoach('Save Beer & end Evening 2');
	await clickAction(page, '[data-tut="done"]');
	log('Evening 2 complete');

	// === EVENING 3 (Final Evening — Goal Tracker active) ===
	await waitCoach('Final Evening');
	await until('GoalTracker shown', () => page.$('[data-tut-goals]'), 10_000);

	// Verify non-overlap between CoachCard, GoalTracker, and Ada's rival panel
	const layout = await page.evaluate(() => {
		const rect = (sel: string) => {
			const el = document.querySelector<HTMLElement>(sel);
			if (!el) return null;
			const r = el.getBoundingClientRect();
			return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
		};
		const hit = (
			a: { top: number; bottom: number; left: number; right: number } | null,
			b: { top: number; bottom: number; left: number; right: number } | null
		) => !!a && !!b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
		const coach = rect('[data-tut-coach]');
		const goals = rect('[data-tut-goals]');
		const rival = rect('[data-tut="rival:1"]');
		return {
			coach,
			goals,
			rival,
			coachHitsGoals: hit(coach, goals),
			coachHitsRival: hit(coach, rival),
			goalsHitsRival: hit(goals, rival)
		};
	});
	log(`Evening 3 right-rail layout: ${JSON.stringify(layout)}`);
	if (layout.coachHitsGoals) throw new Error('CoachCard overlaps GoalTracker');
	if (layout.coachHitsRival) throw new Error('CoachCard overlaps Ada rival panel');
	if (layout.goalsHitsRival) throw new Error('GoalTracker overlaps Ada rival panel');

	await clickAction(page, '[data-tut="bonus:0"]');

	await waitCoach('Your 10-VP Noble arrives');
	await clickAction(page, '[data-tut="keep"]');

	await waitCoach('Draft a 6 for mega Beer');
	await draftFour();

	await waitCoach('Brew 7 Beer on Brewer & Barrel');
	await placeDie(page, 6, 'tile:brewer');
	await placeDie(page, 1, 'tile:brewer');
	await placeDie(page, 6, 'tile:brewer');
	await placeDie(page, 4, 'tile:barrel');

	await waitCoach('Serve your Noble & Regular');
	await placeDie(page, 2, 'table:0');
	await placeDie(page, 2, 'table:2');

	await waitCoach('Lock in your final plan');
	await clickAction(page, '[data-tut="ready"]');

	await waitCoach('Collect all 6 dice');
	await collectAllPlaced(page, 6);

	await waitCoach('Recruit a 10-VP Noble');
	await clickAction(page, '[data-tut="act:nobles"]');
	await clickAction(page, '[data-tut="choice:0"]');
	await clickAction(page, '[data-tut="prompt-confirm"]');

	await waitCoach('Buy a Table for +2 VP');
	await clickAction(page, '[data-tut="tavern:table"]');
	await clickAction(page, '[data-tut="prompt-confirm"]');

	await waitCoach('End your final turn');
	await clickAction(page, '[data-tut="done"]');

	// Wait for Ada's final turn + Scoring + TutorialComplete
	await until('TutorialComplete modal', () => page.$('[data-tut-complete]'), 25_000);
	log('TutorialComplete modal shown');

	if (errors.length) {
		throw new Error(`Browser errors:\n${errors.join('\n')}`);
	}

	await browser.close();
}

run(main);
