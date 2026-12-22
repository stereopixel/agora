// Screenshots of pages at phone and desktop width, light and dark, for checking a design.
// Usage (from web/, with `bun run dev` running): bun scripts/shots.ts <outDir> <path[@waitMs][#action]...>
//   action `play<N>` plays this seat for N seconds; `click=<label>` clicks a button or link;
//   `tap=<css>` clicks the first element matching a selector. Actions run in order.
//   AUDIT=1 also reports, per shot: horizontal overflow, tap targets under 44px (phone widths),
//   text under WCAG AA contrast and buttons without a name. Exits 1 if anything is found.
//   REDUCED=1 emulates prefers-reduced-motion.
//   Each shot is announced as `[i/total]`, tried up to three times (a crashed browser is
//   relaunched) and, if it still fails, listed at the end; the rest carry on.
//   Any Content-Security-Policy violation is always a problem (run against `bun run preview` to
//   test the built pages, which carry the CSP).
import puppeteer from 'puppeteer-core';

const [out, ...targets] = process.argv.slice(2);
const ORIGIN = process.env.ORIGIN ?? 'http://localhost:5180';
/** `SIZES=table`: the windows a game's table is checked at (docs/table-quality.md). */
const PRESETS: Record<string, string> = {
	table: '1920x1080,1440x900,1280x720,1024x768,390x844'
};
const sizesEnv = process.env.SIZES ?? '390x844,1280x800';
const sizes = (PRESETS[sizesEnv] ?? sizesEnv).split(',').map((s) => s.split('x').map(Number));
const schemes = (process.env.SCHEMES ?? 'light').split(',');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let problems = 0;

/** Runs in the page: what fails the audit. */
function audit(phone: boolean): string[] {
	const out: string[] = [];
	const visible = (e: Element) => {
		const r = e.getBoundingClientRect();
		const st = getComputedStyle(e);
		return (
			r.width > 0 &&
			r.height > 0 &&
			st.visibility !== 'hidden' &&
			!e.closest('[aria-hidden="true"], [inert], dialog:not([open])')
		);
	};
	const what = (e: Element) =>
		`<${e.tagName.toLowerCase()}> "${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}"`;
	if (document.documentElement.scrollWidth > innerWidth + 1)
		out.push(`overflow: page is ${document.documentElement.scrollWidth}px wide at ${innerWidth}px`);
	// Design rule: no unintended horizontal scrollbars in sidebars, action tiles, or cost rows.
	for (const el of document.querySelectorAll('.my-rail, .side-mat, .act, .cost, .tracks')) {
		if (!visible(el)) continue;
		if (el.scrollWidth > el.clientWidth + 2)
			out.push(`horizontal overflow (${el.scrollWidth}px > ${el.clientWidth}px) in ${what(el)}`);
	}
	// Image clipping guard: painted icons inside buttons/costs/stats must fit inside their clipping box.
	for (const img of document.querySelectorAll(
		'.act img, .cost img, .seat img, .stat img, .build-tile img'
	)) {
		if (!visible(img)) continue;
		const st = getComputedStyle(img);
		if (st.objectFit === 'cover') continue;
		const ir = img.getBoundingClientRect();
		for (let p = img.parentElement; p && p !== document.body; p = p.parentElement) {
			const pst = getComputedStyle(p);
			if (pst.overflow === 'visible' && pst.overflowX === 'visible' && pst.overflowY === 'visible')
				continue;
			const pr = p.getBoundingClientRect();
			const vScroll = pst.overflowY === 'auto' || pst.overflowY === 'scroll';
			const horizClip = ir.left < pr.left - 1.5 || ir.right > pr.right + 1.5;
			const vertClip = !vScroll && (ir.top < pr.top - 1.5 || ir.bottom > pr.bottom + 1.5);
			if (horizClip || vertClip) {
				out.push(
					`clipped image (${Math.round(ir.width)}×${Math.round(ir.height)}) inside ${what(p)}`
				);
			}
			break;
		}
	}
	for (const e of document.querySelectorAll('button, a[href], input, select, summary')) {
		if (!visible(e)) continue;
		if (e.tagName === 'BUTTON' && !e.textContent?.trim() && !e.getAttribute('aria-label'))
			out.push(`unnamed button ${e.outerHTML.slice(0, 80)}`);
		// A control inside a <label> is tapped through the whole label.
		const r = ((e.tagName === 'INPUT' && e.closest('label')) || e).getBoundingClientRect();
		// Inline links inside running text are exempt (WCAG 2.5.8).
		if (
			phone &&
			(r.width < 44 || r.height < 44) &&
			!e.closest('p') &&
			!(e as HTMLButtonElement).disabled
		)
			out.push(`small target ${Math.round(r.width)}×${Math.round(r.height)} ${what(e)}`);
	}
	// Any CSS colour (oklab, color-mix…) to [r, g, b, a] through a canvas pixel.
	const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
	const parse = (c: string) => {
		ctx.clearRect(0, 0, 1, 1);
		ctx.fillStyle = c;
		ctx.fillRect(0, 0, 1, 1);
		const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
		return [r, g, b, a / 255];
	};
	const lum = ([r, g, b]: number[]) => {
		const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
		return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
	};
	const mix = (top: number[], under: number[]) => {
		const a = top[3] ?? 1;
		return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a));
	};
	/**
	 * The colour behind an element; null when it's an image or gradient, or when nothing opaque is
	 * behind it at all (a see-through dock floating over a painted board): can't tell.
	 */
	function behind(e: Element | null): number[] | null {
		const layers: number[][] = [];
		let opaque = false;
		for (let n = e; n; n = n.parentElement) {
			const st = getComputedStyle(n);
			if (st.backgroundImage !== 'none') return null;
			const c = parse(st.backgroundColor);
			if ((c[3] ?? 1) > 0) {
				layers.push(c);
				if ((c[3] ?? 1) >= 1) {
					opaque = true;
					break;
				}
			}
		}
		if (!opaque && layers.length) return null;
		let base = [255, 255, 255];
		for (const l of layers.reverse()) base = mix(l, base);
		return base;
	}
	function fading(e: Element): boolean {
		for (let n: Element | null = e; n; n = n.parentElement)
			for (const a of n.getAnimations()) {
				const effect = a.effect as KeyframeEffect | null;
				if (
					a.playState === 'running' &&
					effect &&
					Number.isFinite(effect.getComputedTiming().endTime as number) &&
					effect.getKeyframes().some((k) => 'opacity' in k)
				)
					return true;
			}
		return false;
	}
	const seen = new Set<string>();
	const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	for (let t = walker.nextNode(); t; t = walker.nextNode()) {
		const el = t.parentElement;
		if (!el || !t.textContent?.trim() || !visible(el) || el.closest('button:disabled, .sr-only'))
			continue;
		// Text mid-fade (a line making way for a delta pill) isn't how it reads.
		if (fading(el)) continue;
		const st = getComputedStyle(el);
		let opacity = 1;
		for (let n: Element | null = el; n; n = n.parentElement)
			opacity *= Number(getComputedStyle(n).opacity);
		const bg = behind(el);
		if (!bg) continue;
		const fg = mix([...parse(st.color).slice(0, 3), (parse(st.color)[3] ?? 1) * opacity], bg);
		const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
		const ratio = (hi + 0.05) / (lo + 0.05);
		const size = parseFloat(st.fontSize);
		const large = size >= 24 || (size >= 18.6 && Number(st.fontWeight) >= 700);
		const key = `${t.textContent.trim().slice(0, 30)}`;
		if (ratio < (large ? 3 : 4.5) && !seen.has(key)) {
			seen.add(key);
			out.push(`contrast ${ratio.toFixed(2)} "${key}"`);
		}
	}
	return out;
}

const launch = () =>
	puppeteer.launch({
		executablePath: process.env.CHROME ?? 'google-chrome-stable',
		headless: true,
		args: ['--no-sandbox']
	});
let browser = await launch();

/** One page at one size and scheme: what it printed and how many audit problems it had. */
async function shoot(t: string, w: number, h: number, scheme: string) {
	const [pathWait, ...actions] = t.split('#');
	const action = actions.join('#') || undefined;
	const [path, wait] = pathWait.split('@');
	const say: string[] = [];
	let found = 0;
	const page = await browser.newPage();
	try {
		page.on('pageerror', (e) => say.push(`pageerror ${path} ${e.message}`));
		page.on('console', (m) => m.type() === 'error' && say.push(`console ${path} ${m.text()}`));
		await page.evaluateOnNewDocument(() => {
			const w = window as unknown as { __csp: string[] };
			w.__csp = [];
			document.addEventListener('securitypolicyviolation', (e) =>
				w.__csp.push(`${e.effectiveDirective} blocked ${e.blockedURI || 'inline'}`)
			);
		});
		await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
		await page.emulateMediaFeatures([
			{ name: 'prefers-color-scheme', value: scheme },
			{ name: 'prefers-reduced-motion', value: process.env.REDUCED === '1' ? 'reduce' : '' }
		]);
		await page.goto(ORIGIN + path, { waitUntil: 'networkidle0' });
		await sleep(Number(wait ?? 800));
		for (const act of actions) {
			if (act.startsWith('play')) {
				// Plays this seat for N seconds: picks and passes 3 cards, plays the first legal card.
				const until = Date.now() + Number(act.slice(4) || 15) * 1000;
				while (Date.now() < until) {
					await page.evaluate(() => {
						const cards = [
							...document.querySelectorAll<HTMLButtonElement>(
								'[aria-label="Your hand"] button:not([disabled])'
							)
						];
						const pass = [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) =>
							b.textContent?.trim().startsWith('Pass ')
						);
						if (pass) {
							const chosen = cards.filter((c) => c.getAttribute('aria-pressed') === 'true').length;
							if (chosen < 3) cards.find((c) => c.getAttribute('aria-pressed') !== 'true')?.click();
							else if (!pass.disabled) pass.click();
						} else cards[0]?.click();
					});
					await sleep(400);
				}
			}
			if (act.startsWith('click=')) {
				// Clicks the button with this accessible label (aria-label or its text), else the
				// first whose text starts with it.
				const label = decodeURIComponent(act.slice(6));
				await page.evaluate((l) => {
					const all = [...document.querySelectorAll<HTMLElement>('button, a')];
					const b =
						all.find((e) => e.getAttribute('aria-label') === l || e.textContent?.trim() === l) ??
						all.find((e) => e.textContent?.trim().startsWith(l));
					b?.click();
				}, label);
				await sleep(700);
			}
			if (act.startsWith('tap=')) {
				await page.evaluate(
					(sel) => {
						document
							.querySelector<HTMLElement | SVGElement>(sel)
							?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
					},
					decodeURIComponent(act.slice(4))
				);
				await sleep(500);
			}
			if (act.startsWith('scroll=')) {
				// Scrolls the first element matching this selector into view (inside sheets too).
				await page.evaluate(
					(sel) => {
						document.querySelector(sel)?.scrollIntoView({ block: 'center' });
					},
					decodeURIComponent(act.slice(7))
				);
				await sleep(1000);
			}
			if (act === 'click-first') {
				const b = await page.$('[data-shot]');
				await b?.click();
				await sleep(700);
			}
		}
		const csp = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
		for (const v of csp) say.push(`CSP ${path} ${w} ${scheme}: ${v}`);
		found += csp.length;
		if (process.env.AUDIT === '1') {
			const bad = await page.evaluate(audit, w < 640);
			for (const f of bad) say.push(`AUDIT ${path} ${w} ${scheme}: ${f}`);
			found += bad.length;
		}
		const name = `${path.replace(/[^a-z0-9]+/gi, '_')}${action ? '_' + action.replace(/[^a-z0-9]+/gi, '-').slice(0, 40) : ''}_${w}_${scheme}.png`;
		await page.screenshot({ path: `${out}/${name}`, fullPage: process.env.FULL === '1' });
		say.push(name);
		return { say, found };
	} finally {
		await page.close().catch(() => {});
	}
}

const shots = targets.flatMap((t) =>
	sizes.flatMap(([w, h]) => schemes.map((scheme) => ({ t, w, h, scheme })))
);
const failed: string[] = [];
try {
	for (const [i, { t, w, h, scheme }] of shots.entries()) {
		const what = `${t.split(/[@#]/)[0]} ${w}x${h} ${scheme}`;
		console.log(`[${i + 1}/${shots.length}] ${what}`);
		for (let attempt = 1; ; attempt++) {
			try {
				if (!browser.connected) browser = await launch();
				const { say, found } = await shoot(t, w, h, scheme);
				for (const line of say) console.log(line);
				problems += found;
				break;
			} catch (e) {
				const why = e instanceof Error ? e.message : String(e);
				console.log(`attempt ${attempt} failed: ${why}`);
				if (attempt === 3) {
					failed.push(`${what}: ${why}`);
					break;
				}
				await browser.close().catch(() => {});
				browser = await launch();
			}
		}
	}
} finally {
	await browser.close().catch(() => {});
}
for (const f of failed) console.log(`FAILED ${f}`);
if (problems || failed.length) {
	console.log(`${problems} audit problems, ${failed.length} shots failed`);
	process.exit(1);
}
