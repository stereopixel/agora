// End-to-end test for the Driftwake interactive tutorial (`/tutorial?game=driftwake`).
// Walks through every explain step, strict action step, scripted bot turn, Armory purchase,
// co-op negotiation, Terms composer, Goal Tracker, and final TutorialComplete screen,
// failing on any console or page error.
import { launch, log, newPage, run, sleep, startWeb, until } from './e2e-lib.js';

const PORT = 4197;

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

async function scrollAndClick(page: import('puppeteer-core').Page, selector: string) {
	await until(
		`exists ${selector}`,
		async () => {
			const els = await page.$$(selector);
			for (const el of els) {
				const ok = await el.evaluate((n) => {
					const r = n.getBoundingClientRect();
					const btn = n.tagName === 'BUTTON' ? n : n.querySelector('button');
					const disabled = btn ? (btn as HTMLButtonElement).disabled : false;
					return r.width > 0 && r.height > 0 && !disabled;
				});
				if (ok) return true;
			}
			return false;
		},
		20_000
	);
	await page.evaluate((sel) => {
		const els = document.querySelectorAll<HTMLElement>(sel);
		for (const el of els) {
			const r = el.getBoundingClientRect();
			if (r.width <= 0 || r.height <= 0) continue;
			const target = (el.tagName === 'BUTTON' ? el : el.querySelector('button')) ?? el;
			target.scrollIntoView({ block: 'center', behavior: 'instant' });
			(target as HTMLElement).click();
			return;
		}
		throw new Error(`missing visible ${sel}`);
	}, selector);
}

async function main() {
	const origin = await startWeb(PORT, { peer: 9001 });
	const browser = await launch();
	const ctx = await browser.createBrowserContext();
	const page = await newPage(ctx, { signaling: 'self', store: false }, 'dw-tutorial');
	await page.setViewport({ width: 1280, height: 800 });

	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
	page.on('console', (m) => {
		if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
	});

	log('opening /tutorial?game=driftwake');
	await page.goto(`${origin}/tutorial?game=driftwake`, { waitUntil: 'networkidle0' });

	await until('welcome card', () => page.$('[data-tut-coach]'), 15_000);
	log('tutorial loaded with CoachCard');

	const next = async () => {
		await clickVisible(page, '[data-tut-next]');
		await sleep(150);
	};
	const waitStep = async (titlePart: string) => {
		await until(
			`step "${titlePart}"`,
			async () => {
				const text = await page
					.$eval('[data-tut-coach]', (el) => el.textContent ?? '')
					.catch(() => '');
				return text.includes(titlePart);
			},
			25_000
		);
		await sleep(120);
	};
	const confirm = async () => {
		await scrollAndClick(page, '[data-tut="confirm"]');
		await sleep(150);
	};
	const tapAndConfirm = async (sel: string) => {
		await scrollAndClick(page, sel);
		await sleep(120);
		// Some buttons (like Done buying or Accept) may send directly without a separate confirm step.
		const hasConfirm = await page.$('[data-tut="confirm"]');
		if (hasConfirm) await confirm();
	};

	// 1. Intro & HUD orientation (5 explain steps)
	await waitStep('Welcome to Driftwake');
	await next();
	await waitStep('Your Ship Mat');
	await next();
	await waitStep('Contracts on the Dispatch');
	await next();
	await waitStep('The Armory');
	await next();
	await waitStep('Your Rivals');
	await next();

	// 2. Keep Objectives: drop Turncoat (card 152)
	await waitStep('Discard 1 of 3 Objectives');
	await tapAndConfirm('[data-tut="choice-drop-152"]');
	log('dropped Turncoat');

	// 3. Turn 1: Solo Flare Escape (slot 0)
	await waitStep('Fly Flare Escape Solo');
	await scrollAndClick(page, '[data-tut="contract-0"]');
	await sleep(120);
	await tapAndConfirm('[data-tut="choice-solo"]');
	log('launched Flare Escape solo');

	// Hazard Dice explain
	await waitStep('Hazard Dice & Actions');
	await next();

	// Play 2x Reactor, Thruster, 2x Shield, Pass
	await waitStep('Play a Reactor');
	await tapAndConfirm('[data-tut="card-0"]');
	await waitStep('Play Your Second Reactor');
	await tapAndConfirm('[data-tut="card-0"]');
	await waitStep('Play Thruster');
	await tapAndConfirm('[data-tut="card-1"]');
	await waitStep('Play Your First Shield');
	await tapAndConfirm('[data-tut="card-2"]');
	await waitStep('Play Your Second Shield');
	await tapAndConfirm('[data-tut="card-2"]');
	await waitStep('Finish the Contract');
	await tapAndConfirm('[data-tut="btn-pass"]');
	log('completed Flare Escape');

	// Turn 1 Buying: Echo Plate + Hob Darrow + Done
	await waitStep('Install Echo Plate');
	await tapAndConfirm('[data-tut="armory-0"]');
	await waitStep('Hire Hob Darrow');
	await tapAndConfirm('[data-tut="crew-104"]');
	await waitStep('Finish Buying');
	await tapAndConfirm('[data-tut="btn-done"]');
	log('bought Echo Plate and Hob Darrow');

	// Turn 1 Claim Lone Rescuer
	await waitStep('Claim Lone Rescuer');
	const hasBtnClaim = await page.$('[data-tut="btn-claim"]');
	if (hasBtnClaim) {
		await tapAndConfirm('[data-tut="btn-claim"]');
	} else {
		await tapAndConfirm('[data-tut="choice-claim"]');
	}
	log('claimed Lone Rescuer (2 Prestige)');

	// Turn 2: Accept Ada's deal on Ghost Hulk
	await waitStep('Accept Ada’s Deal');
	await tapAndConfirm('[data-tut="btn-accept"]');
	log('accepted Ghost Hulk deal');

	// Turn 2: Play Reactor, Damage 1, Damage 1, Pass
	await waitStep('Play Reactor');
	await tapAndConfirm('[data-tut="card-0"]');
	await waitStep('Play Damage 1');
	await tapAndConfirm('[data-tut="card-3"]');
	await waitStep('Play Your Second Damage 1');
	await tapAndConfirm('[data-tut="card-3"]');
	await waitStep('Complete Ghost Hulk');
	await tapAndConfirm('[data-tut="btn-pass"]');
	log('completed Ghost Hulk (3 Prestige)');

	// Turn 4: Goal Tracker appears! Negotiate Stranded Envoy (slot 2)
	await waitStep('Lead a Grand Fleet');
	await until('Goal Tracker visible', () => page.$('[data-tut-goals]'), 10_000);
	log('Goal Tracker visible');
	await scrollAndClick(page, '[data-tut="contract-2"]');
	await sleep(120);
	await tapAndConfirm('[data-tut="choice-negotiate"]');

	// Propose terms: check Ada & Ben, give Ada 1 Cr + 1 Bonus + 1 Die, Ben 1 Cr + 1 Die
	await waitStep('Propose Terms to Both Allies');
	await scrollAndClick(page, '[data-tut="propose-terms"]');
	await sleep(120);
	await scrollAndClick(page, '[data-tut="terms-ally-1"]');
	await scrollAndClick(page, '[data-tut="terms-ally-2"]');
	await scrollAndClick(page, '[data-tut="terms-cell-1-credits"]');
	await scrollAndClick(page, '[data-tut="terms-cell-1-bonus"]');
	await scrollAndClick(page, '[data-tut="terms-cell-1-dice"]');
	await scrollAndClick(page, '[data-tut="terms-cell-2-credits"]');
	await scrollAndClick(page, '[data-tut="terms-cell-2-dice"]');
	await scrollAndClick(page, '[data-tut="send-propose"]');
	log('proposed Grand Fleet terms');

	// Launch
	await waitStep('Launch the Mission');
	await tapAndConfirm('[data-tut="btn-launch"]');
	log('launched Stranded Envoy');

	// Play free Shield (Echo Plate), Hob Darrow (+1 Action), Pass
	await waitStep('Free Shield via Echo Plate');
	await tapAndConfirm('[data-tut="card-2"]');
	await waitStep('Play Hob Darrow');
	await scrollAndClick(page, '[data-tut="card-104"]');
	await sleep(120);
	await tapAndConfirm('[data-tut="choice-play-alt"]');
	await waitStep('Pass the Floor');
	await tapAndConfirm('[data-tut="btn-pass"]');
	log('passed floor to Ada & Ben');

	// Turn 4 Buying: Done
	await waitStep('Proceed to Objectives');
	await tapAndConfirm('[data-tut="btn-done"]');

	// Claim Grand Fleet -> 5 Prestige!
	await waitStep('Claim Grand Fleet');
	const hasWinClaim = await page.$('[data-tut="btn-claim"]');
	if (hasWinClaim) {
		await tapAndConfirm('[data-tut="btn-claim"]');
	} else {
		await tapAndConfirm('[data-tut="choice-claim"]');
	}
	log('claimed Grand Fleet (5 Prestige)');

	// Outro & TutorialComplete
	await waitStep('Victory — 5 to 0!');
	await next();
	await until('TutorialComplete dialog', () => page.$('[data-tut-complete]'), 15_000);
	log('TutorialComplete screen reached!');

	if (errors.length) {
		throw new Error(`Browser errors during Driftwake tutorial:\n${errors.join('\n')}`);
	}
	log('PASS: Driftwake tutorial completed with 0 errors');
	await browser.close();
}

run(main);
