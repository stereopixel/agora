// What each design state offers (buttons, board targets, words), before and after taps, so a
// refactor can be compared with what it replaced.
// Usage (from web/, with `bun run dev` running):
//   bun scripts/behaviour.ts record <game> <out.json> [state...]
//   bun scripts/behaviour.ts compare <before.json> <after.json>     (exits 1 if anything differs)
// Steps (see behaviour-walks.ts): `c:<text>` clicks a button by words or label; `<list><n>` clicks
// the n-th live element of a named list. Env: CHROME, ORIGIN, IGNORE (a regex of button lines to
// leave out of a comparison, for additions you meant).
import { readFileSync, writeFileSync } from 'node:fs';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { WALKS, type Walks } from './behaviour-walks.js';

const ORIGIN = process.env.ORIGIN ?? 'http://localhost:5180';
const SIZES = [
	[1440, 900],
	[390, 844]
];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Seen {
	trail: (string | null)[];
	buttons: string[];
	marks: string[];
	text: string;
}

function press(page: Page, step: string, lists: Walks['lists']) {
	return page.evaluate(
		(step, lists) => {
			const words = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();
			const live = (e: Element) =>
				!(e as HTMLButtonElement).disabled &&
				e.getClientRects().length > 0 &&
				!e.closest('nav, [data-mat-seat], [inert]');
			let el: Element | undefined;
			if (step.startsWith('c:')) {
				const t = step.slice(2);
				const all = [...document.querySelectorAll('button')].filter(live);
				const find = (f: (s: string) => boolean) =>
					all.find((x) => f(words(x)) || f(x.getAttribute('aria-label') ?? ''));
				el = find((s) => s === t) ?? find((s) => s.startsWith(t));
			} else {
				const [, key, n] = step.match(/^([a-z]+)(\d+)$/) ?? [];
				const css = lists[key];
				if (!css) throw new Error(`no list for step ${step}`);
				el = [...document.querySelectorAll(css)].filter(live)[Number(n)];
			}
			el?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			return el ? (el.getAttribute('aria-label') ?? words(el)).slice(0, 60) : null;
		},
		step,
		lists
	);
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
	const browser = await puppeteer.launch({
		executablePath: process.env.CHROME ?? 'google-chrome-stable',
		headless: true,
		args: ['--no-sandbox']
	});
	const result: Record<string, Seen> = {};
	const errors: string[] = [];
	try {
		for (const [w, h] of SIZES) {
			for (const [i, s] of states.entries()) {
				console.log(`[${w} ${i + 1}/${states.length}] ${s}`);
				for (const walk of [[], ...walks.states[s]]) {
					const url = `${ORIGIN}/design?s=${walks.prefix}-${s}`;
					const { seen, failures } = await attempt(browser, url, [w, h], walk, walks.lists);
					result[`${w} ${s} ${walk.join(' > ')}`] = seen;
					errors.push(...failures);
				}
			}
		}
	} finally {
		await browser.close();
	}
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
			const clean = (l: (string | null)[]) =>
				l.map(String).filter((s) => field !== 'buttons' || !ignore?.test(s));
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
