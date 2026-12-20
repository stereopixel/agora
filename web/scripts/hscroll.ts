// Lists every element in a design scene that scrolls or overflows horizontally.
// Usage (from web/, dev server running): bun scripts/hscroll.ts <scene>[,<scene>...] [WxH,...]
import puppeteer from 'puppeteer-core';

const scenes = (process.argv[2] ?? 'dw-planning').split(',');
const sizes = (process.argv[3] ?? '1440x900').split(',').map((s) => s.split('x').map(Number));
const ORIGIN = process.env.ORIGIN ?? 'http://localhost:5180';
const browser = await puppeteer.launch({
	executablePath: process.env.CHROME,
	// real scrollbars take width (classic desktop ones): headless hides them by default,
	// which hides the horizontal overflow they cause
	ignoreDefaultArgs: ['--hide-scrollbars'],
	args: ['--no-sandbox']
});
for (const s of scenes)
	for (const [w, h] of sizes) {
		const page = await browser.newPage();
		await page.setViewport({ width: w, height: h });
		await page.goto(`${ORIGIN}/design?s=${s}`, { waitUntil: 'networkidle2' });
		await new Promise((r) => setTimeout(r, 2000));
		const hits = await page.evaluate(() => {
			const out: string[] = [];
			for (const e of document.querySelectorAll('*')) {
				const cs = getComputedStyle(e);
				const el = e as HTMLElement;
				if (el.clientWidth > 4 && !el.closest('.sr-only')) {
					const scrolls = /(auto|scroll)/.test(cs.overflowX);
					if (!scrolls || el.scrollWidth <= el.clientWidth + 1) continue;
					out.push(
						`SCROLLS ${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)} client=${el.clientWidth} scroll=${el.scrollWidth}`
					);
				}
			}
			const bars = [...document.querySelectorAll<HTMLElement>('*')].filter(
				(e) => e.offsetWidth - e.clientWidth > 8 && getComputedStyle(e).overflowY !== 'visible'
			).length;
			out.push(`(${bars} elements show a classic vertical scrollbar)`);
			return out.slice(0, 25);
		});
		console.log(`\n== ${s} ${w}x${h}`);
		for (const l of hits) console.log(l);
		await page.close();
	}
await browser.close();
