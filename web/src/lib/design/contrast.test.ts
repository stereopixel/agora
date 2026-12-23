// Every surface that holds text, with the ink meant for it, meets WCAG AA (4.5:1) in light and
// dark. Read from app.css itself, so a token change that breaks a pair fails here.
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { THEMES, type ThemeValue } from './themes.js';

const css = readFileSync(new URL('../../app.css', import.meta.url), 'utf8');
const root = css.slice(css.indexOf(':root {'), css.indexOf('\n}', css.indexOf(':root {')));
const tokens = new Map<string, string>();
for (const m of root.matchAll(/--([\w-]+):\s*([^;]+);/g)) tokens.set(m[1], m[2].trim());

function value(
	name: string,
	theme: 'light' | 'dark',
	over: Record<string, ThemeValue> = {}
): string {
	const own = over[`--${name}`];
	if (own && typeof own !== 'string') return own[theme === 'light' ? 0 : 1];
	const v = own ?? tokens.get(name);
	if (!v) throw new Error(`--${name} is not set in app.css`);
	const pair = v.match(/^light-dark\(\s*(#[0-9a-f]{6})\s*,\s*(#[0-9a-f]{6})\s*\)$/i);
	if (pair) return theme === 'light' ? pair[1] : pair[2];
	const ref = v.match(/^var\(--([\w-]+)\)$/);
	if (ref) return value(ref[1], theme, over);
	if (!/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`--${name}: can't read ${v}`);
	return v;
}

function luminance(hex: string) {
	const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
	const [r, g, b] = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function ratio(a: string, b: string) {
	const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
	return (x + 0.05) / (y + 0.05);
}

/** [surface, ink]: body text sits on these. */
const PAIRS: [string, string][] = [
	['bg', 'ink'],
	['bg', 'ink-soft'],
	['surface', 'ink'],
	['surface', 'ink-soft'],
	['surface-2', 'ink'],
	['surface-2', 'ink-soft'],
	['accent', 'accent-ink'],
	['surface', 'link'],
	['bg', 'link'],
	// the zine: kraft bands, stamps and badges, accent and good text on paper and cards
	['kraft', 'ink'],
	['kraft', 'ink-soft'],
	['ochre-soft', 'ink'],
	['bg', 'accent'],
	['surface', 'accent'],
	['surface', 'good'],
	['bg', 'danger'],
	// the site's night bands and shop tiles (both modes)
	['night', 'on-night'],
	['night', 'on-night-soft'],
	['night-2', 'on-night-soft'],
	['night', 'on-night-danger'],
	['night-accent', 'night-accent-ink'],
	// table surfaces (M16)
	['plate', 'on-plate'],
	['plate', 'on-plate-soft'],
	['plate', 'on-plate-hot'],
	['plate', 'on-plate-good'],
	['plate', 'on-plate-danger'],
	['plate-2', 'on-plate-hot'],
	['plate-2', 'on-plate'],
	['plate-2', 'on-plate-soft'],
	['plate-sunk', 'on-plate'],
	['plate-sunk', 'on-plate-soft'],
	['paper', 'on-paper'],
	['paper', 'on-paper-soft'],
	['paper-2', 'on-paper'],
	['paper-2', 'on-paper-soft'],
	['paper', 'on-paper-hot'],
	['paper', 'on-paper-good'],
	['paper', 'on-paper-danger'],
	['paper-2', 'on-paper-hot'],
	['paper-2', 'on-paper-danger'],
	['bw-card', 'on-paper-hot'],
	['bw-card', 'on-paper-soft'],
	// Briarwood
	['bw-card', 'bw-card-ink'],
	...['cats', 'eagles', 'hedgehogs', 'otter', 'lizards', 'otters', 'crows', 'moles'].map(
		(c) => [`bw-${c}`, 'bw-on-cloth'] as [string, string]
	),
	// Marchwall
	['mw-cloth', 'on-plate'],
	// the spotlight's small words on a seat's colour ("Give", "Get")
	...[0, 1, 2, 3, 4, 5, 6, 7].map((i): [string, string] => [`seat-tag-${i}`, `on-seat-${i}`])
];

/** What a table theme colours: the frame's own surfaces, and the rulebook's page made from them. */
const OWN = ['bg', 'surface', 'surface-2', 'kraft', 'ochre-soft', 'accent', 'danger'];
const THEMED: [string, string][] = [
	...PAIRS.filter(([bg]) => OWN.includes(bg)),
	['surface-2', 'accent'],
	['surface', 'danger'],
	['surface', 'ink-faint'],
	['accent-soft', 'ink'],
	['good-soft', 'good'],
	['danger-soft', 'danger']
];

describe('text contrast', () => {
	for (const theme of ['light', 'dark'] as const)
		for (const [bg, ink] of PAIRS)
			test(`${theme}: --${ink} on --${bg}`, () => {
				expect(ratio(value(bg, theme), value(ink, theme))).toBeGreaterThanOrEqual(4.5);
			});
});

describe('table themes', () => {
	for (const t of THEMES)
		for (const mode of ['light', 'dark'] as const)
			for (const [bg, ink] of THEMED)
				test(`${t.id}, ${mode}: --${ink} on --${bg}`, () => {
					expect(ratio(value(bg, mode, t.vars), value(ink, mode, t.vars))).toBeGreaterThanOrEqual(
						4.5
					);
				});
});
