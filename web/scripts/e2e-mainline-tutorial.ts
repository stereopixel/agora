// End-to-end test for a tutorial (`/tutorial?game=<game>`; Mainline's unless another game is named), on
// a desktop and a phone at once. Follows the card: Next on what it explains, and a real click on whatever it points at when it
// asks for something. Fails if the card covers its target, if anything it points at can't be clicked,
// or on any page error. `SHOTS=<dir>` photographs every step.
import { launch, log, newPage, run, sleep, startWeb } from './e2e-lib.js';

const PORT = 4205 + 10 * Number(process.env.E2E_SLOT ?? 0);
const SHOTS = process.env.SHOTS;
const GAME = process.argv[2] ?? 'mainline';
const SIZES = [
	{ width: 1280, height: 800 },
	{ width: 390, height: 844 }
];

async function play(origin: string, browser: Awaited<ReturnType<typeof launch>>, i: number) {
	const size = SIZES[i];
	const ctx = await browser.createBrowserContext();
	const page = await newPage(ctx, { signaling: 'self', store: false }, `tutorial-${i}`);
	await page.setViewport({ ...size, hasTouch: size.width < 500 });
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(`page error: ${(e as Error).message}`));
	page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
	await page.goto(`${origin}/tutorial?game=${GAME}`, { waitUntil: 'networkidle0' });

	const seen: string[] = [];
	const until = Date.now() + 150_000;
	let last = '';
	let still = 0;
	while (Date.now() < until) {
		const s = await page.evaluate(() => {
			if (document.querySelector('[data-tut-complete]')) return { done: true as const };
			const coach = document.querySelector<HTMLElement>('[data-tut-coach]');
			if (!coach) return null;
			const box = (e: Element) => {
				const r = e.getBoundingClientRect();
				return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
			};
			const id = coach.dataset.tutTarget ?? '';
			const el = [...document.querySelectorAll(`[data-tut="${CSS.escape(id)}"]`)].find((e) => {
				const r = e.getBoundingClientRect();
				return r.width > 0 && r.height > 0;
			});
			// a route is tapped on one of its spaces: the middle of its box may be bare map
			const spot = el?.querySelector('.slot') ?? el;
			return {
				done: false as const,
				title: coach.querySelector('h1,h2,h3,strong')?.textContent?.trim() ?? '',
				watching:
					coach.classList.contains('watching') || /Watch the table/.test(coach.textContent ?? ''),
				next: !!coach.querySelector('[data-tut-next]'),
				id,
				coach: box(coach),
				target: el ? box(el) : null,
				spot: spot ? box(spot) : null
			};
		});
		if (s?.done) {
			await sleep(300);
			if (SHOTS) await page.screenshot({ path: `${SHOTS}/${i}-end.png` });
			log(`${size.width}: finished after ${seen.length} cards`);
			if (errors.length) throw new Error(errors.join('\n'));
			await ctx.close();
			return seen;
		}
		// act once the card and what it points at stand still
		const now = JSON.stringify([s?.title, s?.id, s?.coach, s?.spot].map((x) => x ?? null));
		still = now === last ? still + 1 : 0;
		last = now;
		if (!s || still < 2 || (s.watching && !s.next)) {
			await sleep(110);
			continue;
		}
		const name = `${s.title} → ${s.id}`;
		if (seen.at(-1) !== name) {
			seen.push(name);
			if (SHOTS)
				await page.screenshot({
					path: `${SHOTS}/${i}-${String(seen.length).padStart(2, '0')}.png`
				});
		}
		const [c, t] = [s.coach, s.target];
		if (t && t.w < size.width * 0.8 && c.l < t.r && c.r > t.l && c.t < t.b && c.b > t.t)
			throw new Error(`${size.width}: the card covers "${s.id}" at "${s.title}"`);
		if (s.next) await page.click('[data-tut-next]');
		else if (s.spot) await page.mouse.click(s.spot.l + s.spot.w / 2, s.spot.t + s.spot.h / 2);
		still = 0;
		await sleep(200);
	}
	if (SHOTS) await page.screenshot({ path: `${SHOTS}/${i}-stuck.png` });
	throw new Error(`${size.width}: stuck at ${seen.at(-1)}\n${errors.join('\n')}`);
}

run(async () => {
	const origin = await startWeb(PORT, { peer: 9001 });
	const browser = await launch();
	try {
		const both = await Promise.allSettled(SIZES.map((_, i) => play(origin, browser, i)));
		for (const r of both) if (r.status === 'rejected') log(String(r.reason));
		if (both.some((r) => r.status === 'rejected')) throw new Error('the tutorial failed');
	} finally {
		await browser.close();
	}
});
