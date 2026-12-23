// The shop's product pictures: the real table in each look (whole, tiles only, theme only),
// by day and by night, from a sample state on /design. Run after changing a look's art or theme:
//   bun scripts/shop-shots.ts        (from web/, with `bun run dev` up; ffmpeg on the path)
// Writes static/shop/<item>-<both|tiles|theme>-<light|dark>.webp (skins/shop.ts `shopPicture`).
import { mkdirSync, rmSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { launch } from './e2e-lib.js';
import { SKINS, itemOf } from '../src/lib/skins/catalog.js';

const ORIGIN = process.env.ORIGIN ?? 'http://localhost:5180';
const OUT = 'static/shop';
/** The sample state each game is photographed in. */
const STATE: Record<string, string> = { marchwall: 'mw-waiting' };
const [W, H] = [1120, 700];
mkdirSync(OUT, { recursive: true });

const jobs = SKINS.filter((s) => s.art && STATE[s.game]).flatMap((s) => {
	const theme = SKINS.find((t) => itemOf(t) === s.id && t.theme)?.theme;
	// the free look has one picture; a paid one shows its parts too
	return (s.free ? (['both'] as const) : (['both', 'tiles', 'theme'] as const)).flatMap((part) =>
		(['light', 'dark'] as const).map((scheme) => ({ s, theme, part, scheme }))
	);
});
const browser = await launch();
async function lane() {
	for (let j = jobs.shift(); j; j = jobs.shift()) {
		const p = await browser.newPage();
		await p.setViewport({ width: W, height: H, deviceScaleFactor: 1.25 });
		await p.emulateMediaFeatures([
			{ name: 'prefers-color-scheme', value: j.scheme },
			{ name: 'prefers-reduced-motion', value: 'reduce' }
		]);
		const q = new URLSearchParams({ s: STATE[j.s.game]!, bare: '1' });
		if (j.part !== 'theme') q.set('skin', j.s.id);
		if (j.part !== 'tiles' && j.theme) q.set('theme', j.theme);
		await p.goto(`${ORIGIN}/design?${q}`, { waitUntil: 'networkidle2', timeout: 40_000 });
		// throws if the table never draws: a blank picture must not reach the shop
		await p.waitForSelector('[data-mat-seat]', { timeout: 30_000 });
		await new Promise((r) => setTimeout(r, 1500));
		// closer in: the painting is what's for sale
		for (let i = 0; i < 2; i++) await p.click('[aria-label="Zoom in"]').catch(() => {});
		await new Promise((r) => setTimeout(r, 500));
		const name = `${OUT}/${j.s.id}-${j.part}-${j.scheme}`;
		await p.screenshot({ path: `${name}.png` as `${string}.png` });
		await p.close();
		if (statSync(`${name}.png`).size < 100_000) throw new Error(`${name} came out empty`);
		const r = spawnSync('ffmpeg', [
			'-loglevel',
			'error',
			'-y',
			'-i',
			`${name}.png`,
			'-quality',
			'80',
			`${name}.webp`
		]);
		rmSync(`${name}.png`);
		if (r.status) throw new Error(String(r.stderr));
		console.log(name);
	}
}
await Promise.all([lane(), lane(), lane()]);
await browser.close();
process.exit(0);
