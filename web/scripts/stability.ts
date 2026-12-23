// The no-layout-shift tenet (docs/ui-standard.md), checked: on a table in the shared layout
// (`TableFrame`), opening things never moves or resizes a region. For each design state of a game
// it measures every `[data-region]` box, takes each step of the state's walks
// (`behaviour-walks.ts`) and every tab of the phone sheet, and fails if a region's box changed;
// and it notes where the regions differ between states (keeping, trading…): the opponents strip
// may grow by a row when a player holds more kinds of things (a decision, not a failure), but a
// board that shrinks a lot between states is worth a look.
// Usage (from web/, with `bun run dev` running):
//   bun scripts/stability.ts <game> [state...]
// Env: CHROME, ORIGIN, SIZES (default 390x844,1280x800,844x390), JOBS (browsers run at once,
// default 6: every walk is its own job, so they spread over them).
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { WALKS, press, type Walks } from './behaviour-walks.js';

const ORIGIN = process.env.ORIGIN ?? 'http://localhost:5180';
const SIZES = (process.env.SIZES ?? '390x844,1280x800,844x390')
	.split(',')
	.map((s) => s.split('x').map(Number));
/** A region may move by less than this many px (sub-pixel rounding). */
const SLACK = 1;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Boxes = Record<string, [number, number, number, number]>;

function regions(page: Page): Promise<Boxes> {
	return page.evaluate(() => {
		const out: Record<string, [number, number, number, number]> = {};
		for (const el of document.querySelectorAll<HTMLElement>('[data-region]')) {
			const name = el.dataset.region!;
			// the overlay comes and goes by design: it floats, so it can't move anything
			if (name === 'overlay') continue;
			const r = el.getBoundingClientRect();
			out[name] = [r.x, r.y, r.width, r.height].map(Math.round) as [number, number, number, number];
		}
		return out;
	});
}

/** What moved between two measures, as readable lines. */
function moved(a: Boxes, b: Boxes): string[] {
	const out: string[] = [];
	for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
		if (!a[k] || !b[k]) {
			out.push(`${k} ${a[k] ? 'went away' : 'appeared'}`);
			continue;
		}
		if (a[k].some((v, i) => Math.abs(v - b[k][i]) > SLACK))
			out.push(`${k} ${a[k].join(',')} → ${b[k].join(',')}`);
	}
	return out;
}

/** The phone sheet's tabs: each is a step (clicked by its position). */
function tabCount(page: Page): Promise<number> {
	return page.evaluate(() => document.querySelectorAll('[data-region="me"] [role=tab]').length);
}
function clickTab(page: Page, n: number) {
	return page.evaluate((n) => {
		const el = document.querySelectorAll<HTMLElement>('[data-region="me"] [role=tab]')[n];
		el?.click();
		return el?.textContent?.trim() ?? null;
	}, n);
}

async function open(browser: Browser, url: string, [width, height]: number[]): Promise<Page> {
	const page = await browser.newPage();
	await page.setViewport({ width, height });
	await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
	await page.goto(url, { waitUntil: 'load' });
	// a busy machine can take seconds to start the page; a table with no regions never shows one
	await page.waitForSelector('[data-region]', { timeout: 15_000 }).catch(() => {});
	await page.waitForNetworkIdle({ concurrency: 2, timeout: 5000 }).catch(() => {});
	await sleep(900);
	return page;
}

/** One fresh page: measure a state, or take one walk through it. */
type Job =
	| { kind: 'measure'; size: number[]; state: string }
	| { kind: 'walk'; size: number[]; state: string; plan: (string | number)[] };

/** What a job found, kept in job order so the report reads the same however they ran. */
interface Found {
	boxes?: Boxes;
	tabs?: number;
	steps: number;
	shifts: string[];
	skipped?: boolean;
}

async function run(browser: Browser, job: Job, url: string, walks: Walks): Promise<Found> {
	const page = await open(browser, url, job.size);
	try {
		if (job.kind === 'measure')
			return { boxes: await regions(page), tabs: await tabCount(page), steps: 0, shifts: [] };
		const start = await regions(page);
		if (!Object.keys(start).length) return { steps: 0, shifts: [], skipped: true };
		const found: Found = { steps: 0, shifts: [] };
		for (const [n, step] of job.plan.entries()) {
			const did =
				typeof step === 'number'
					? `tab ${await clickTab(page, step)}`
					: await press(page, step, walks.lists);
			await sleep(400);
			found.steps++;
			const now = await regions(page);
			const where = `${job.size.join('x')} ${job.state} > ${job.plan.slice(0, n + 1).join(' > ')} (${did})`;
			for (const m of moved(start, now)) found.shifts.push(`${where}: ${m}`);
		}
		return found;
	} finally {
		await page.close().catch(() => {});
	}
}

/** One job hung (a page that never answers) must name itself, not hold up the run. */
function inTime<R>(work: Promise<R>, job: unknown): Promise<R> {
	let timer: ReturnType<typeof setTimeout>;
	const late = new Promise<never>((_, fail) => {
		timer = setTimeout(() => fail(new Error(`hung for 60s: ${JSON.stringify(job)}`)), 60_000);
	});
	return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Runs the jobs over `n` browsers, each taking the next job when it is free. */
async function pool<T>(jobs: T[], n: number, work: (browser: Browser, job: T) => Promise<Found>) {
	const out: Found[] = new Array(jobs.length);
	let next = 0;
	const worker = async () => {
		const browser = await puppeteer.launch({
			executablePath: process.env.CHROME ?? 'google-chrome-stable',
			headless: true,
			args: ['--no-sandbox']
		});
		try {
			while (next < jobs.length) {
				const i = next++;
				out[i] = await inTime(work(browser, jobs[i]), jobs[i]);
			}
		} finally {
			await browser.close();
		}
	};
	// all of them end (and close their browser) before a failure is thrown
	const ended = await Promise.allSettled(Array.from({ length: Math.min(n, jobs.length) }, worker));
	for (const e of ended) if (e.status === 'rejected') throw e.reason;
	return out;
}

async function main(game: string, only: string[]) {
	const walks: Walks | undefined = WALKS[game];
	if (!walks) throw new Error(`no walks for ${game}: ${Object.keys(WALKS).join(', ')}`);
	const states = Object.keys(walks.states).filter((s) => !only.length || only.includes(s));
	const jobsAtOnce = Math.max(1, Number(process.env.JOBS ?? 6));
	const url = (s: string) => `${ORIGIN}/design?s=${walks.prefix}-${s}`;

	// first each state's regions and its phone tabs, then every walk (the tabs walk last)
	const measures: Job[] = SIZES.flatMap((size) =>
		states.map((state) => ({ kind: 'measure' as const, size, state }))
	);
	const measured = await pool(measures, jobsAtOnce, (b, j) => run(b, j, url(j.state), walks));
	const notes: string[] = [];
	const jobs: Job[] = [];
	for (const size of SIZES) {
		const at = (state: string) =>
			measured[measures.findIndex((m) => m.size === size && m.state === state)];
		const first = states[0];
		for (const state of states) {
			if (state !== first)
				for (const m of moved(at(first).boxes!, at(state).boxes!))
					notes.push(`${size.join('x')} ${first} → ${state}: ${m}`);
			const tabs = at(state).tabs ?? 0;
			const plans = [...walks.states[state], ...(tabs ? [[...Array(tabs).keys()]] : [])];
			for (const plan of plans) jobs.push({ kind: 'walk', size, state, plan });
		}
	}
	const found = await pool(jobs, jobsAtOnce, (b, j) => run(b, j, url(j.state), walks));

	if (found.some((f) => f.skipped)) {
		console.log(`${game}: not in the shared layout (no [data-region]); skipped`);
		return;
	}
	for (const size of SIZES)
		for (const state of states) {
			const n = jobs.filter((j) => j.size === size && j.state === state).length;
			console.log(`${size.join('x')} ${state}: ${n} walks`);
		}
	const problems = found.flatMap((f) => f.shifts);
	const checked = found.reduce((n, f) => n + f.steps, 0);
	for (const n of notes) console.log(`between states: ${n}`);
	for (const p of problems) console.log(`SHIFT ${p}`);
	console.log(`${checked} steps checked, ${problems.length} shifts`);
	if (problems.length) process.exit(1);
}

const [game, ...only] = process.argv.slice(2);
if (!game) {
	console.log('usage: stability.ts <game> [state...]');
	process.exit(2);
}
await main(game, only);
