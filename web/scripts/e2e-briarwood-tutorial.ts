// End-to-end test for Briarwood's four tutorials (`/tutorial?game=briarwood`): plays each one to its
// end, on a desktop and a phone, by doing only what the card points at (`data-tut-target`), so a
// step whose card points at the wrong thing fails. Each time the card settles it must not cover its
// target (docs/ui-standard.md tenet 17). Also checks the picker, Back, Next tutorial and Done.
//
// Usage (from web/): bun run e2e:briarwood-tutorial · SHOTS=<dir> saves a picture of every step ·
// ONLY=<faction> plays one.
import { mkdirSync } from 'node:fs';
import type { Page } from 'puppeteer-core';
import { launch, log, newPage, run, sleep, startWeb, until } from './e2e-lib.js';

const PORT = 4199 + 10 * Number(process.env.E2E_SLOT ?? 0);
const SHOTS = process.env.SHOTS;
const ALL = ['marquise', 'eyrie', 'alliance', 'vagabond'];
const FACTIONS = process.env.ONLY ? [process.env.ONLY] : ALL;
const SIZES = [
	{ name: 'desktop', width: 1280, height: 800 },
	{ name: 'phone', width: 390, height: 844 }
];

interface Seen {
	title: string;
	target: string | null;
	next: boolean;
	/** A step to watch, nothing to press. */
	watch: boolean;
	done: boolean;
	/** The card and its target on screen, when both are. */
	card?: DOMRect;
	at?: DOMRect;
	/** The target can be pressed now. */
	ready: boolean;
}

const look = (page: Page): Promise<Seen> =>
	page.evaluate(() => {
		const card = document.querySelector('[data-tut-coach]');
		const target = card?.getAttribute('data-tut-target') ?? null;
		const els = target ? [...document.querySelectorAll(`[data-tut="${CSS.escape(target)}"]`)] : [];
		const el = els.find((e) => {
			const r = e.getBoundingClientRect();
			return r.width > 0 && r.height > 0;
		});
		const btn = el?.closest('button') ?? el?.querySelector('button');
		return {
			title: card?.querySelector('.title')?.textContent?.trim() ?? '',
			target,
			next: !!document.querySelector('[data-tut-next]'),
			watch: !!card?.querySelector('.wait') || !card?.querySelector('.title'),
			done: !!document.querySelector('[data-tut-complete]'),
			card: card?.getBoundingClientRect().toJSON(),
			at: el?.getBoundingClientRect().toJSON(),
			ready: !!el && !(btn as HTMLButtonElement | null)?.disabled
		};
	});

const press = (page: Page, target: string) =>
	page.evaluate((id) => {
		for (const el of document.querySelectorAll(`[data-tut="${CSS.escape(id)}"]`)) {
			const r = el.getBoundingClientRect();
			if (r.width <= 0 || r.height <= 0) continue;
			const btn = el.closest('button') ?? el.querySelector('button');
			if (btn) btn.click();
			else el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
			return;
		}
	}, target);

/** The card, once it stands still. */
async function settled(page: Page): Promise<Seen> {
	let last = await look(page);
	for (let i = 0; i < 40; i++) {
		await sleep(120);
		const now = await look(page);
		if (now.target === last.target && now.card?.x === last.card?.x && now.card?.y === last.card?.y)
			return now;
		last = now;
	}
	return last;
}

/** How much of the target the card hides, 0 to 1. */
function hidden({ card, at }: Seen): number {
	if (!card || !at) return 0;
	const w = Math.min(card.right, at.right) - Math.max(card.left, at.left);
	const h = Math.min(card.bottom, at.bottom) - Math.max(card.top, at.top);
	return w > 0 && h > 0 ? (w * h) / (at.width * at.height) : 0;
}

/** Follows the card to the end of the tutorial. */
async function follow(page: Page, where: string) {
	const began = Date.now();
	let key = '';
	let since = Date.now();
	let n = 0;
	for (;;) {
		const s = await look(page);
		if (s.done) break;
		const now = `${s.title} → ${s.target}`;
		if (now !== key) {
			key = now;
			since = Date.now();
			if (s.title && (s.next || s.ready)) {
				const still = await settled(page);
				if (`${still.title} → ${still.target}` === now) {
					// a whole card or seat may be larger than the room beside it: only things to press count
					if (still.target && !still.next && hidden(still) > 0.02)
						throw new Error(`${where}: the card covers "${still.target}" at "${still.title}"`);
					if (SHOTS)
						await page.screenshot({
							path: `${SHOTS}/${where}-${String(n++).padStart(2, '0')}.png` as `${string}.png`
						});
				}
			}
		}
		if (Date.now() - since > 45_000) {
			if (SHOTS) await page.screenshot({ path: `${SHOTS}/${where}-stuck.png` });
			throw new Error(`${where}: stuck at "${now}"`);
		}
		if (s.next) await page.click('[data-tut-next]').catch(() => {});
		else if (s.target && s.ready && !s.watch) await press(page, s.target);
		await sleep(250);
	}
	log(`${where}: played to the end in ${Math.round((Date.now() - began) / 1000)} s ✓`);
}

async function main() {
	if (SHOTS) mkdirSync(SHOTS, { recursive: true });
	const origin = await startWeb(PORT, { peer: 9001 });
	const browser = await launch();
	const errors: string[] = [];
	const open = async (name: string, size: (typeof SIZES)[number]) => {
		const page = await newPage(
			await browser.createBrowserContext(),
			{ signaling: 'self', store: false },
			name
		);
		await page.setViewport({ width: size.width, height: size.height });
		page.on('console', (m) => {
			if (m.type() === 'error' && !m.text().includes('status of 404'))
				errors.push(`${name}: console.error: ${m.text()}`);
		});
		page.on('pageerror', (e) => errors.push(`${name}: ${(e as Error).message}`));
		return page;
	};
	const title = (page: Page, text: string) =>
		until(`step "${text}"`, async () => (await look(page)).title.includes(text), 20_000);
	try {
		await Promise.all(
			SIZES.map(async (size) => {
				const page = await open(size.name, size);
				for (const f of FACTIONS) {
					await page.goto(`${origin}/tutorial?game=briarwood&id=briarwood-${f}`, {
						waitUntil: 'networkidle0'
					});
					await until(`${f} opens`, async () => (await look(page)).title !== '', 20_000);
					await follow(page, `${f}-${size.name}`);
				}
			})
		);

		if (FACTIONS.length === ALL.length) {
			const page = await open('picker', SIZES[0]);
			await page.goto(`${origin}/tutorial?game=briarwood`, { waitUntil: 'networkidle0' });
			await until(
				'picker with 4 factions',
				() =>
					page.evaluate(
						() => document.querySelectorAll('[data-tut-picker] [data-tut-pick]').length === 4
					),
				15_000
			);
			await page.click('[data-tut-pick="briarwood-marquise"]');
			await title(page, 'Welcome to Briarwood');
			await page.click('[data-tut-next]');
			await title(page, 'Your side');
			await page.click('[data-tut-back]');
			await title(page, 'Welcome to Briarwood');
			await follow(page, 'marquise-from-picker');
			await page.click('[data-tut-next-tutorial="briarwood-eyrie"]');
			await title(page, 'The Eyrie Dynasties');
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
			log('Picker, Back, Next tutorial and Done ✓');
		}
		if (errors.length) throw new Error(`Browser errors:\n${errors.join('\n')}`);
		log(`PASS — ${FACTIONS.length} Briarwood tutorials played to the end at both sizes`);
	} catch (e) {
		log(`problem: ${(e as Error).message}`);
		throw e;
	} finally {
		await browser.close();
	}
}

run(main);
