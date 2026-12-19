// End-to-end test for Briarwood's multi-faction tutorial suite (`/tutorial?game=briarwood`).
// Verifies the Faction Tutorial Picker, plays through the full Marquise tutorial to 10-0 victory
// with layout non-overlap assertions, tests "Next: Eyrie Dynasties →" progression, verifies
// completion persistence on the picker, and checks Alliance & Vagabond tutorials load cleanly.
import { launch, log, newPage, run, sleep, startWeb, until } from './e2e-lib.js';

const PORT = 4199;

async function waitStep(page: import('puppeteer-core').Page, titleSubstr: string) {
	await until(
		`step "${titleSubstr}"`,
		async () => {
			const text = await page.evaluate(
				() => document.querySelector('[data-tut-coach] .title')?.textContent ?? ''
			);
			return text.includes(titleSubstr);
		},
		20_000
	);
}

async function clickNext(page: import('puppeteer-core').Page) {
	await until(
		'next button',
		() => page.evaluate(() => !!document.querySelector('[data-tut-next]')),
		15_000
	);
	await page.evaluate(() => {
		const btn = document.querySelector<HTMLButtonElement>('[data-tut-next]');
		if (!btn) throw new Error('missing [data-tut-next]');
		btn.click();
	});
}

async function clickTut(page: import('puppeteer-core').Page, tutId: string) {
	const sel = `[data-tut="${tutId}"]`;
	await until(
		`visible ${sel}`,
		() =>
			page.evaluate((s) => {
				const els = [...document.querySelectorAll<Element>(s)];
				for (const el of els) {
					const r = el.getBoundingClientRect();
					if (r.width <= 0 && r.height <= 0) continue;
					const btn =
						el.tagName === 'BUTTON'
							? (el as HTMLButtonElement)
							: el.querySelector<HTMLButtonElement>('button');
					if (btn && btn.disabled) continue;
					return true;
				}
				return false;
			}, sel),
		20_000
	);
	await page.evaluate((s) => {
		const els = [...document.querySelectorAll<Element>(s)];
		for (const el of els) {
			const r = el.getBoundingClientRect();
			if (r.width <= 0 && r.height <= 0) continue;
			const parentBtn = el.closest('button');
			if (parentBtn) {
				if (parentBtn.disabled) continue;
				parentBtn.scrollIntoView({ block: 'center', behavior: 'instant' });
				parentBtn.click();
				return;
			}
			const childBtn = el.querySelector<HTMLButtonElement>('button');
			if (childBtn) {
				if (childBtn.disabled) continue;
				childBtn.scrollIntoView({ block: 'center', behavior: 'instant' });
				childBtn.click();
				return;
			}
			el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
			return;
		}
		throw new Error(`no visible clickable element for ${s}`);
	}, sel);
}

async function checkLayout(page: import('puppeteer-core').Page, label: string) {
	const rects = await page.evaluate(() => {
		const box = (sel: string) => {
			for (const el of document.querySelectorAll(sel)) {
				const r = el.getBoundingClientRect();
				if (r.width > 0 && r.height > 0)
					return { x: r.x, y: r.y, r: r.right, b: r.bottom, w: r.width, h: r.height };
			}
			return null;
		};
		return {
			coach: box('[data-tut-coach]'),
			goals: box('[data-tut-goals]'),
			rival: box('[data-tut="seat:1"]'),
			mine: box('[data-tut="seat:0"]')
		};
	});
	const overlaps = (
		a: { x: number; y: number; r: number; b: number } | null,
		b: { x: number; y: number; r: number; b: number } | null
	) => !!a && !!b && a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y;

	const coachHitsGoals = overlaps(rects.coach, rects.goals);
	const coachHitsRival = overlaps(rects.coach, rects.rival);
	const coachHitsMine = overlaps(rects.coach, rects.mine);
	log(
		`layout (${label}): coachHitsGoals=${coachHitsGoals} coachHitsRival=${coachHitsRival} coachHitsMine=${coachHitsMine}`
	);
	if (coachHitsGoals || coachHitsRival || coachHitsMine) {
		throw new Error(`Layout overlap at ${label}: ${JSON.stringify(rects)}`);
	}
}

async function main() {
	const origin = await startWeb(PORT, { peer: 9001 });
	const browser = await launch();
	const errors: string[] = [];
	try {
		const ctx = await browser.createBrowserContext();
		const page = await newPage(ctx, { signaling: 'self', store: false }, 'bw-tutorial');
		await page.setViewport({ width: 1280, height: 800 });
		page.on('console', (m) => {
			if (m.type() === 'error' && !m.text().includes('status of 404')) {
				errors.push(`console.error: ${m.text()}`);
			}
		});
		page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));

		// 1. Open Briarwood tutorial picker
		log('Opening /tutorial?game=briarwood picker...');
		await page.goto(`${origin}/tutorial?game=briarwood`, { waitUntil: 'networkidle0' });
		await until(
			'picker with 4 factions',
			() =>
				page.evaluate(
					() => document.querySelectorAll('[data-tut-picker] [data-tut-pick]').length === 4
				),
			15_000
		);
		log('Picker shows all 4 base factions ✓');

		// 2. Launch Marquise tutorial
		await page.click('[data-tut-pick="briarwood-marquise"]');
		await waitStep(page, 'Welcome to Briarwood');
		await clickNext(page);
		await waitStep(page, 'Your faction mat');
		await clickNext(page);
		await waitStep(page, 'Your rival: Ada');

		// Test Back button
		await page.click('[data-tut-back]');
		await waitStep(page, 'Your faction mat');
		await clickNext(page);
		await waitStep(page, 'Your rival: Ada');
		await clickNext(page);

		// Setup: Pick Marquise, Dam g0, Mill g0, Workshop g1, Lodge g4
		await waitStep(page, 'Claim the Marquise');
		await clickTut(page, 'pick:marquise');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'Place your Dam');
		await clickTut(page, 'glade:0');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'Place your starting Mill');
		await clickTut(page, 'glade:0');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'Place your starting Workshop');
		await clickTut(page, 'glade:1');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'Place your starting Lodge');
		await clickTut(page, 'glade:4');
		await clickTut(page, 'prompt-confirm');

		// Turn 1: Craft Long Walk (card 0), Build Workshop g1, Recruit, March g7->g5, End Day
		await waitStep(page, 'Craft at the start of Day');
		await clickTut(page, 'card:0');
		await clickTut(page, 'play-card');

		await waitStep(page, 'Build a second Workshop');
		await clickTut(page, 'act:build-workshop');
		await clickTut(page, 'glade:1');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'Recruit warriors');
		await clickTut(page, 'act:recruit');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'March warriors forward');
		await clickTut(page, 'act:march');
		await clickTut(page, 'glade:7');
		await clickTut(page, 'glade:5');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'End Day & draw at Dusk');
		await clickTut(page, 'prompt-next');

		// Turn 2: Craft Harvest Fair (card 1), March g5->g9 (2 warriors), Battle g9, Hawk (card 2), Overtime (card 6), Recruit, End Day
		await waitStep(page, 'Craft Harvest Fair');
		await clickTut(page, 'card:1');
		await clickTut(page, 'play-card');

		await waitStep(page, 'March into Ada');
		await clickTut(page, 'act:march');
		await clickTut(page, 'glade:5');
		await clickTut(page, 'glade:9');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'Battle in Glade 10');
		await clickTut(page, 'act:battle');
		await clickTut(page, 'glade:9');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'Spend a Bird card');
		await clickTut(page, 'act:hawk');
		await clickTut(page, 'card:2');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'Overtime for extra Timber');
		await clickTut(page, 'act:overtime');
		await clickTut(page, 'glade:0');
		await clickTut(page, 'card:6');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'Recruit & end Turn 2');
		await clickTut(page, 'act:recruit');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'End Day');
		await clickTut(page, 'prompt-next');

		// Turn 3 (Goal Tracker visible!): Craft Trail Boots (card 8), Build Mill g4, Build Workshop g3 -> WIN!
		await waitStep(page, 'Craft Trail Boots');
		await checkLayout(page, 'marquise-turn-3-goals');
		await clickTut(page, 'card:8');
		await clickTut(page, 'play-card');

		await waitStep(page, 'Build a second Mill');
		await clickTut(page, 'act:build-mill');
		await clickTut(page, 'glade:4');
		await clickTut(page, 'prompt-confirm');

		await waitStep(page, 'Build a third Workshop to win');
		await clickTut(page, 'act:build-workshop');
		await clickTut(page, 'glade:3');
		await clickTut(page, 'prompt-confirm');

		// Outro + TutorialComplete + Next tutorial link
		await waitStep(page, 'Victory for the Marquise');
		await clickNext(page);
		await until(
			'TutorialComplete dialog',
			() => page.evaluate(() => !!document.querySelector('[data-tut-complete]')),
			15_000
		);
		log('Marquise tutorial completed cleanly ✓');

		// Click "Next: Eyrie Dynasties →"
		await page.click('[data-tut-next-tutorial="briarwood-eyrie"]');
		await waitStep(page, 'The Eyrie Dynasties');
		await clickNext(page);
		await waitStep(page, 'Your mat & Edict');
		await clickNext(page);
		await waitStep(page, 'Claim the Eyrie');
		await clickTut(page, 'pick:eyrie');
		await clickTut(page, 'prompt-confirm');
		await waitStep(page, 'Choose your Lord');
		await clickTut(page, 'lord:architect');
		await clickTut(page, 'prompt-confirm');
		await waitStep(page, 'Program your Edict');
		log('Eyrie progression & setup verified ✓');

		// Check picker shows Marquise as Done
		await page.goto(`${origin}/tutorial?game=briarwood`, { waitUntil: 'networkidle0' });
		await until(
			'marquise done badge',
			() =>
				page.evaluate(
					() =>
						document
							.querySelector('[data-tut-pick="briarwood-marquise"] .badge.done')
							?.textContent?.includes('Done') ?? false
				),
			10_000
		);
		log('Picker completion badge persisted ✓');

		// Smoke-check Alliance & Vagabond tutorials load cleanly
		for (const [id, title] of [
			['briarwood-alliance', 'The Woodland Alliance'],
			['briarwood-vagabond', 'The Vagabond']
		] as const) {
			await page.goto(`${origin}/tutorial?game=briarwood&id=${id}`, { waitUntil: 'networkidle0' });
			await waitStep(page, title);
			await sleep(200);
			log(`${id} loaded cleanly ✓`);
		}

		if (errors.length) {
			throw new Error(`Browser errors:\n${errors.join('\n')}`);
		}
		log('PASS — Briarwood multi-faction tutorial suite verified with 0 errors!');
	} finally {
		await browser.close();
	}
}

run(main);
