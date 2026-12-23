// What each design state offers (buttons, board targets, words), before and after taps, so a
// refactor can be compared with what it replaced.
// Usage (from web/, with `bun run dev` running):
//   bun scripts/behaviour.ts record <game> <out.json> [state...]
//   bun scripts/behaviour.ts compare <before.json> <after.json>     (exits 1 if anything differs)
// Steps (see behaviour-walks.ts): `c:<text>` clicks a button by words or label; `<list><n>` clicks
// the n-th live element of a named list. Env: CHROME, ORIGIN, JOBS (browsers at
// once, default 6), IGNORE (a regex of button lines to
// leave out of a comparison, for additions you meant).
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { WALKS, press, type Walks } from './behaviour-walks.js';

const ORIGIN = process.env.ORIGIN ?? 'http://localhost:5180';
const SIZES = [
	[1440, 900],
	[390, 844]
];
/** Browsers at once. */
const JOBS = Number(process.env.JOBS ?? 6);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Seen {
	trail: (string | null)[];
	buttons: string[];
	marks: string[];
	text: string;
}

function look(page: Page) {
	return page.evaluate(() => {
		const words = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
		const shown = (e: Element) =>
			!e.closest('[inert], .invisible, nav') && e.getClientRects().length > 0;
		return {
			buttons: [...document.querySelectorAll<HTMLButtonElement>('button')]
				.filter(shown)
				.map((x) =>
					[
						x.getAttribute('aria-label') ?? words(x),
						x.disabled ? 'off' : '',
						x.getAttribute('aria-pressed') === 'true' ? 'on' : ''
					]
						.filter(Boolean)
						.join(' | ')
				),
			marks: [...document.querySelectorAll('svg [role=button]')].map(
				(x) =>
					`${x.getAttribute('aria-label')?.split(/[\n.]/)[0]} ${x.getAttribute('aria-pressed')}`
			),
			text: document.body.innerText.replace(/\n+/g, '\n')
		};
	});
}

/**
 * One walk in a tab of its own (a tab reused over many loads of a dev server can stall), tried
 * again before giving up.
 */
async function attempt(
	browser: Browser,
	url: string,
	[width, height]: number[],
	walk: string[],
	lists: Walks['lists']
): Promise<{ seen: Seen; failures: string[] }> {
	for (let n = 1; ; n++) {
		const page = await browser.newPage();
		const failures: string[] = [];
		try {
			await page.setViewport({ width, height });
			await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
			page.on('pageerror', (e) => failures.push(String(e)));
			await page.goto(url, { waitUntil: 'load' });
			// a dev server's socket may keep the network from ever going quiet
			// a busy machine can take seconds to start the page
			await page.waitForSelector('[data-mat-seat]', { timeout: 15_000 }).catch(() => {});
			await page.waitForNetworkIdle({ concurrency: 2, timeout: 5000 }).catch(() => {});
			await sleep(900);
			const trail: (string | null)[] = [];
			for (const step of walk) {
				trail.push(await press(page, step, lists));
				await sleep(350);
			}
			return { seen: { trail, ...(await look(page)) }, failures };
		} catch (e) {
			if (n === 3) throw e;
			console.log(`retrying ${url}: ${e instanceof Error ? e.message : e}`);
		} finally {
			await page.close().catch(() => {});
		}
	}
}

async function record(game: string, out: string, only: string[]) {
	const walks = WALKS[game];
	if (!walks) throw new Error(`no walks for ${game}: ${Object.keys(WALKS).join(', ')}`);
	const states = Object.keys(walks.states).filter((s) => !only.length || only.includes(s));
	const result: Record<string, Seen> = {};
	const errors: string[] = [];
	const todo = SIZES.flatMap(([w, h]) =>
		states.flatMap((s) => [[], ...walks.states[s]].map((walk) => ({ w, h, s, walk })))
	);
	const keyOf = (t: (typeof todo)[number]) => `${t.w} ${t.s} ${t.walk.join(' > ')}`;
	const found = new Map<string, Seen>();
	const queue = [...todo];
	const worker = async () => {
		// a browser each: pages behind another tab hardly draw
		const browser = await puppeteer.launch({
			executablePath: process.env.CHROME ?? 'google-chrome-stable',
			headless: true,
			args: ['--no-sandbox']
		});
		try {
			for (let t = queue.shift(); t; t = queue.shift()) {
				const url = `${ORIGIN}/design?s=${walks.prefix}-${t.s}`;
				const { seen, failures } = await attempt(browser, url, [t.w, t.h], t.walk, walks.lists);
				found.set(keyOf(t), seen);
				errors.push(...failures);
			}
		} finally {
			await browser.close();
		}
	};
	await Promise.all(Array.from({ length: JOBS }, worker));
	// in the walks' order, whichever page finished first
	for (const t of todo) result[keyOf(t)] = found.get(keyOf(t))!;
	writeFileSync(out, JSON.stringify({ records: result, errors }, null, 1));
	console.log(`${Object.keys(result).length} records, ${errors.length} page errors`);
	for (const e of errors.slice(0, 5)) console.log(e);
	// a step that found nothing is a walk to fix (or a button that went away)
	for (const [k, v] of Object.entries(result))
		if (k.startsWith('1440') && v.trail.includes(null))
			console.log(`unmatched step: ${k} ${JSON.stringify(v.trail)}`);
}

function compare(a: string, b: string) {
	const read = (f: string) => JSON.parse(readFileSync(f, 'utf8')).records as Record<string, Seen>;
	const [x, y] = [read(a), read(b)];
	const ignore = process.env.IGNORE ? new RegExp(process.env.IGNORE) : null;
	let n = 0;
	for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
		if (!x[key] || !y[key]) {
			n++;
			console.log(`only in ${x[key] ? 'before' : 'after'}: ${key}`);
			continue;
		}
		const out: string[] = [];
		for (const field of ['trail', 'buttons', 'marks'] as const) {
			// an offer's countdown differs every run
			const clean = (l: (string | null)[]) =>
				l
					.map((s) => String(s).replace(/\b\d+s\b/g, '…s'))
					.filter((s) => field !== 'buttons' || !ignore?.test(s));
			const [p, q] = [clean(x[key][field]), clean(y[key][field])];
			if (JSON.stringify(p) === JSON.stringify(q)) continue;
			const less = (from: string[], other: string[]) => {
				const left = [...other];
				return from.filter((s) => {
					const i = left.indexOf(s);
					if (i >= 0) left.splice(i, 1);
					return i < 0;
				});
			};
			const [gone, added] = [less(p, q), less(q, p)];
			out.push(
				gone.length || added.length
					? `  ${field}: -${JSON.stringify(gone.slice(0, 6))} +${JSON.stringify(added.slice(0, 6))}`
					: `  ${field}: same entries, new order`
			);
		}
		if (out.length) {
			n++;
			if (n <= 20) console.log([key, ...out].join('\n'));
		}
	}
	console.log(`${n} of ${Object.keys(x).length} records differ`);
	if (n) process.exit(1);
}

const [mode, ...args] = process.argv.slice(2);
if (mode === 'record' && args.length >= 2) await record(args[0], args[1], args.slice(2));
else if (mode === 'compare' && args.length === 2) compare(args[0], args[1]);
else {
	console.log('usage: behaviour.ts record <game> <out.json> [state...] | compare <a> <b>');
	process.exit(2);
}
