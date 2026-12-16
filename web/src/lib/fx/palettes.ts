/**
 * Colours for effects. An effect takes ramps (dark to bright); ours come from two places only:
 * a seat's token (`--seat-N`, read from the page so the canvas matches the CSS), turned into a ramp
 * the way the art kit shades (cool in shadow, warm in light), or the named material ramps below,
 * taken from the painted art. A game never passes raw colours.
 */

type Rgb = [number, number, number];

const SHADOW: Rgb = [0x1a, 0x14, 0x28]; // the kit's cool ink
const LIGHT: Rgb = [0xff, 0xf4, 0xdc]; // the kit's warm highlight

function parse(hex: string): Rgb | null {
	const m = hex.trim().match(/^#([0-9a-f]{6})$/i);
	if (!m) return null;
	const n = parseInt(m[1], 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const mix = (a: Rgb, b: Rgb, k: number): Rgb =>
	a.map((x, i) => Math.round(x + (b[i] - x) * k)) as Rgb;
const hex = (c: Rgb) => '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');

/** Five steps from one colour: three shadows toward cool ink, the colour, a warm light. */
export function ramp(base: string): string[] {
	const c = parse(base);
	if (!c) return [...MATERIALS.ink];
	return [
		mix(c, SHADOW, 0.78),
		mix(c, SHADOW, 0.5),
		mix(c, SHADOW, 0.22),
		c,
		mix(c, LIGHT, 0.45)
	].map(hex);
}

/** A colour token's ramp (`--die-yellow`), as the page has it. */
export function tokenRamp(token: string): string[] {
	if (typeof document === 'undefined') return [...MATERIALS.ink];
	return ramp(getComputedStyle(document.documentElement).getPropertyValue(token));
}

/** A seat's ramp, from its token as the page has it (eight tokens, as the tables use them). */
export const seatRamp = (seat: number) => tokenRamp(`--seat-${seat % 8}`);

/** The art kit's material ramps (dark to bright), for effects that aren't a seat's. */
export const MATERIALS = {
	ink: ['#1a1428', '#3a2f4a', '#6a5f7a', '#a8a0b4', '#e8e4ec'],
	/** Forest-floor dust and earth. */
	earth: ['#2a1d14', '#5a4230', '#8a6c4e', '#b8a284', '#e8dcc4'],
	/** Gold: points, treasure. */
	gold: ['#3a2008', '#8a5410', '#d48e18', '#f5c13c', '#ffe58a', '#fff6cc', '#ffffff'],
	/** Woodsmoke for a puff. */
	smoke: ['#2c2a30', '#5a5660', '#8c8890', '#c4c0c4', '#eeeae6'],
	/** A hex: violet. */
	hex: ['#140a22', '#2e1650', '#5a2a8a', '#9a5ad0', '#d8b0ff', '#ffffff'],
	/** Bone-white dice pips: ink and lit. */
	pip: ['#1c120c', '#fff4dc'],
	/** Ink pips, for a light die (yellow): rim and dot. */
	pipDark: ['#fff4dc', '#1c120c']
} as const satisfies Record<string, readonly string[]>;
