/**
 * Built avatars: a shape, a colour pair, a pattern, an emblem and a trim, all original art drawn
 * here. An avatar travels as a short code (`shape.palette.pattern.emblem.trim`), so it fits in
 * a hello and can't carry anything but these choices. A malformed code parses to `null`, and the view draws a monogram.
 *
 * Like the skins catalog, this file holds its colours as hex: avatars are printed pieces and look
 * the same in both themes.
 */

export interface AvatarParts {
	shape: number;
	palette: number;
	pattern: number;
	emblem: number;
	trim: number;
}

/** Outlines on a 64×64 board, centred on 32,32. */
export const SHAPES: { name: string; d: string }[] = [
	{ name: 'Round', d: 'M32 4a28 28 0 1 1 0 56a28 28 0 1 1 0-56z' },
	{ name: 'Shield', d: 'M32 4l24 8v18c0 15-10 25-24 30C18 55 8 45 8 30V12z' },
	{ name: 'Hex', d: 'M32 3l25 14.5v29L32 61 7 46.5v-29z' },
	{
		name: 'Tile',
		d: 'M18 5h28a13 13 0 0 1 13 13v28a13 13 0 0 1-13 13H18A13 13 0 0 1 5 46V18A13 13 0 0 1 18 5z'
	},
	{
		name: 'Badge',
		d: 'M32 3l7 5 8.5-.5 3 8 7.5 4-1.5 8.5 4.5 7-6 6 .5 8.5-8 2.5-4 7.5-8.5-1.5L32 61l-6.5-4-8.5 1.5-4-7.5-8-2.5.5-8.5-6-6 4.5-7L3 20.5l7.5-4 3-8 8.5.5z'
	},
	{ name: 'Pebble', d: 'M33 4c14 0 27 9 27 26 0 18-12 30-29 30C15 60 4 49 4 33 4 16 18 4 33 4z' }
];

/** [background, pattern/emblem fill]: flat, printable pairs, each readable under ink lines. */
export const PALETTES: { name: string; bg: string; fg: string }[] = [
	{ name: 'Marigold', bg: '#ffc531', fg: '#fff1c4' },
	{ name: 'Tomato', bg: '#ee5a36', fg: '#ffd2c2' },
	{ name: 'Harbour', bg: '#1f8a8a', fg: '#bfe8e3' },
	{ name: 'Moss', bg: '#5e8f3a', fg: '#dcefc6' },
	{ name: 'Plum', bg: '#7d4a9e', fg: '#e5d3f2' },
	{ name: 'Sky', bg: '#4b9fe1', fg: '#d6ecfb' },
	{ name: 'Rose', bg: '#e8799e', fg: '#fde0ea' },
	{ name: 'Clay', bg: '#b8653a', fg: '#f6d9c6' },
	{ name: 'Ink', bg: '#2c2f3a', fg: '#9aa3b8' },
	{ name: 'Mint', bg: '#7ed3b2', fg: '#e3f7ef' },
	{ name: 'Lilac', bg: '#a99bf0', fg: '#ece8ff' },
	{ name: 'Sand', bg: '#e6cf9a', fg: '#fff6de' }
];

export const INK = '#1d1813';
export const PAPER = '#fff6e6';

/** Patterns, drawn in the palette's light colour inside the shape. */
export const PATTERNS = ['Plain', 'Stripes', 'Dots', 'Waves', 'Checks', 'Rays', 'Half', 'Rings'];

/**
 * Emblems on a 24-unit grid, drawn in ink lines over paper fills. `fill` paths are filled with
 * paper first; `d` is stroked.
 */
export const EMBLEMS: { name: string; fill?: string; d: string }[] = [
	{
		name: 'Anchor',
		d: 'M12 6.5v13M8 10h8M5 14c0 3.5 3 5.5 7 5.5s7-2 7-5.5M12 6.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4z'
	},
	{
		name: 'Volcano',
		fill: 'M3 20l6-11h6l6 11z',
		d: 'M3 20l6-11h6l6 11zM9 9l1.5 3 1.5-2 1.5 2L15 9M10 6c-1-2 1-3.5 2-2 .5-2 3-2 3 0'
	},
	{
		name: 'Lantern',
		fill: 'M7.5 8h9v11h-9z',
		d: 'M7.5 8h9v11h-9zM6 8h12M6 19h12M9.5 8V6h5v2M12 6V3.5M12 11v5'
	},
	{
		name: 'Fox',
		fill: 'M4 4l5 4h6l5-4-1 9-7 7-7-7z',
		d: 'M4 4l5 4h6l5-4-1 9-7 7-7-7zM9 12h.01M15 12h.01M10.5 15.5L12 17l1.5-1.5'
	},
	{
		name: 'Kraken',
		fill: 'M6 11a6 6 0 0 1 12 0v3H6z',
		d: 'M6 14v-3a6 6 0 0 1 12 0v3M6 14c-1 3-3 3-3 5M10 14c0 3-2 4-2 6M14 14c0 3 2 4 2 6M18 14c1 3 3 3 3 5M10 9.5h.01M14 9.5h.01'
	},
	{
		name: 'Hat',
		fill: 'M8 14V7.5c0-1 1-1.5 4-1.5s4 .5 4 1.5V14z',
		d: 'M3 15.5c3 1.5 15 1.5 18 0M8 14V7.5c0-1 1-1.5 4-1.5s4 .5 4 1.5V14M8 11.5h8'
	},
	{ name: 'Key', d: 'M8 15.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 11.5h9M18 11.5v3M21 11.5v3' },
	{
		name: 'Boat',
		fill: 'M3 15h18l-3 4.5H6z',
		d: 'M3 15h18l-3 4.5H6zM12 15V3.5l6 9h-6M12 6.5L7.5 12.5H12'
	},
	{
		name: 'Fish',
		fill: 'M3 12c3-4 7-5 11-5 3 0 5 2 6 5-1 3-3 5-6 5-4 0-8-1-11-5z',
		d: 'M3 12c3-4 7-5 11-5 3 0 5 2 6 5-1 3-3 5-6 5-4 0-8-1-11-5zM3 12l-1.5-3M3 12l-1.5 3M15.5 10.5h.01M10 9c1 2 1 4 0 6'
	},
	{
		name: 'Owl',
		fill: 'M6 6l3 2h6l3-2v9a6 6 0 0 1-12 0z',
		d: 'M6 6l3 2h6l3-2v9a6 6 0 0 1-12 0zM9.5 13a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM14.5 13a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 14.5v1.5'
	},
	{
		name: 'Cat',
		fill: 'M5 4l4 4h6l4-4v10a7 7 0 0 1-14 0z',
		d: 'M5 4l4 4h6l4-4v10a7 7 0 0 1-14 0zM9.5 12.5h.01M14.5 12.5h.01M12 15v1M8 16H4M16 16h4'
	},
	{
		name: 'Crow',
		fill: 'M5 13c0-4 3-7 7-7 3 0 5 2 5 4l4 1.5-4 1.5c0 3-2 6-6 6H5z',
		d: 'M5 13c0-4 3-7 7-7 3 0 5 2 5 4l4 1.5-4 1.5c0 3-2 6-6 6H5zM13.5 10h.01M8 19v2.5M11 19v2.5'
	},
	{
		name: 'Moon',
		fill: 'M17 17.5A8 8 0 1 1 10 4a6.5 6.5 0 0 0 7 13.5z',
		d: 'M17 17.5A8 8 0 1 1 10 4a6.5 6.5 0 0 0 7 13.5zM18 5.5l.7 1.5 1.5.7-1.5.7L18 10l-.7-1.6-1.5-.7 1.5-.7z'
	},
	{
		name: 'Sun',
		fill: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z',
		d: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8'
	},
	{
		name: 'Star',
		fill: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
		d: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z'
	},
	{
		name: 'Leaf',
		fill: 'M5 19C5 10 10 5 20 4c0 10-5 15-15 15z',
		d: 'M5 19C5 10 10 5 20 4c0 10-5 15-15 15zM5 19l9-9M10 14h-3M14 10V7'
	},
	{
		name: 'Mushroom',
		fill: 'M3.5 12a8.5 8.5 0 0 1 17 0z',
		d: 'M3.5 12a8.5 8.5 0 0 1 17 0zM9 12v6.5a1.5 1.5 0 0 0 1.5 1.5h3a1.5 1.5 0 0 0 1.5-1.5V12M8 8.5h.01M12 6.5h.01M16 9h.01'
	},
	{
		name: 'Tower',
		fill: 'M7 8h10v12H7z',
		d: 'M5 20h14M7 20V8h10v12M7 8V4h2v2h2V4h2v2h2V4h2v4M10.5 20v-4a1.5 1.5 0 0 1 3 0v4M11 11h2'
	},
	{
		name: 'Die',
		fill: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
		d: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01'
	},
	{
		name: 'Pawn',
		fill: 'M12 3a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM9 10h6l2 7H7z',
		d: 'M12 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM9 10h6l2 7H7zM5 20.5h14l-1-3.5H6z'
	},
	{
		name: 'Coin',
		fill: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z',
		d: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 10v4'
	},
	{
		name: 'Flame',
		fill: 'M12 21c-4 0-6.5-2.5-6.5-6 0-4 3-6 4-10 2 1.5 3 3.5 3 5.5 1-1 1.5-2 1.5-3 2 1.5 4.5 4 4.5 7.5 0 3.5-2.5 6-6.5 6z',
		d: 'M12 21c-4 0-6.5-2.5-6.5-6 0-4 3-6 4-10 2 1.5 3 3.5 3 5.5 1-1 1.5-2 1.5-3 2 1.5 4.5 4 4.5 7.5 0 3.5-2.5 6-6.5 6zM12 21c-1.5 0-2.5-1-2.5-2.5S11 16 12 14.5c1 1.5 2.5 2.5 2.5 4S13.5 21 12 21z'
	},
	{
		name: 'Wave',
		d: 'M2.5 15c2.5 0 3.5-2 5-2s2.5 2 5 2 3.5-2 5-2 2.5 2 4 2M2.5 19.5c2.5 0 3.5-2 5-2s2.5 2 5 2 3.5-2 5-2 2.5 2 4 2M6 10c0-4 3-6.5 6.5-6.5 2.5 0 4.5 1.5 4.5 3.5-1.5-1-3.5-.5-4 1 2 0 3 1.5 3 3'
	},
	{
		name: 'Peak',
		fill: 'M2.5 19.5l7-12 4 6.5 2.5-3.5 5.5 9z',
		d: 'M2.5 19.5l7-12 4 6.5 2.5-3.5 5.5 9zM7.5 11l2 1.5 2-1.5'
	},
	{
		name: 'Pine',
		fill: 'M12 2.5l5 7h-2.5l4 6h-13l4-6H7z',
		d: 'M12 2.5l5 7h-2.5l4 6h-13l4-6H7zM12 15.5v5'
	},
	{
		name: 'Bolt',
		fill: 'M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z',
		d: 'M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z'
	},
	{
		name: 'Gem',
		fill: 'M7 4h10l4 5-9 11L3 9z',
		d: 'M7 4h10l4 5-9 11L3 9zM3 9h18M9.5 4L8 9l4 11 4-11-1.5-5'
	},
	{
		name: 'Shell',
		fill: 'M12 20L4 11a8 8 0 0 1 16 0z',
		d: 'M12 20L4 11a8 8 0 0 1 16 0zM12 20L8.5 4.5M12 20V3M12 20l3.5-15.5M12 20L5.5 6.5M12 20l6.5-13.5'
	},
	{
		name: 'Compass',
		fill: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17z',
		d: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM15.5 8.5l-2 5-5 2 2-5z'
	},
	{
		name: 'Feather',
		fill: 'M19.5 4.5C12 4 6 9 6 18l3-1c6-1 10-6 10.5-12.5z',
		d: 'M19.5 4.5C12 4 6 9 6 18l3-1c6-1 10-6 10.5-12.5zM4 20.5L15 9'
	},
	{
		name: 'Bloom',
		fill: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
		d: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 9c-1-3 0-5.5 0-5.5S13 6 12 9zM15 12c3-1 5.5 0 5.5 0S18 13 15 12zM12 15c1 3 0 5.5 0 5.5S11 18 12 15zM9 12c-3 1-5.5 0-5.5 0S6 11 9 12zM14.1 9.9c1.4-2.8 4-3.6 4-3.6s-1 2.6-4 3.6zM14.1 14.1c2.8 1.4 3.6 4 3.6 4s-2.6-1-3.6-4zM9.9 14.1c-1.4 2.8-4 3.6-4 3.6s1-2.6 4-3.6zM9.9 9.9c-2.8-1.4-3.6-4-3.6-4s2.6 1 3.6 4z'
	},
	{
		name: 'Cup',
		fill: 'M5 5h11v7a5.5 5.5 0 0 1-11 0z',
		d: 'M5 5h11v7a5.5 5.5 0 0 1-11 0zM16 7.5h1.5a2.5 2.5 0 0 1 0 5H16M6 20.5h9'
	},
	{
		name: 'Bell',
		fill: 'M6 16V10.5a6 6 0 0 1 12 0V16l1.5 2h-15z',
		d: 'M6 16V10.5a6 6 0 0 1 12 0V16l1.5 2h-15zM10 20.5h4M12 4.5V3'
	},
	{
		name: 'Cactus',
		fill: 'M10 21V5.5a2 2 0 0 1 4 0V21z',
		d: 'M10 21V5.5a2 2 0 0 1 4 0V21M10 13H7.5A2.5 2.5 0 0 1 5 10.5V8M14 11h2.5A2.5 2.5 0 0 0 19 8.5V6.5M6.5 21h11'
	},
	{
		name: 'Snail',
		fill: 'M11 18a6 6 0 1 1 0-12 6 6 0 0 1 0 12z',
		d: 'M11 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM11 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 18h16c1.5 0 2.5-1.5 2.5-3V9M19 9l-1-3M21.5 9l1-3'
	},
	{
		name: 'Whale',
		fill: 'M3 13c0-3 3-5 8-5 5 0 9 3 9 7 0 2-1.5 3.5-4 3.5H8c-3 0-5-2.5-5-5.5z',
		d: 'M3 13c0-3 3-5 8-5 5 0 9 3 9 7 0 2-1.5 3.5-4 3.5H8c-3 0-5-2.5-5-5.5zM20 15c1-1 2-3 1.5-5M16.5 11h.01M9 4.5c0 1.5 1 3.5 2 3.5s2-2 2-3.5'
	},
	{
		name: 'Rocket',
		fill: 'M12 2.5c3 2 4.5 5.5 4.5 9.5V16h-9v-4c0-4 1.5-7.5 4.5-9.5z',
		d: 'M12 2.5c3 2 4.5 5.5 4.5 9.5V16h-9v-4c0-4 1.5-7.5 4.5-9.5zM7.5 12.5L5 15v3l2.5-2M16.5 12.5L19 15v3l-2.5-2M12 10.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM10.5 19.5L12 21.5l1.5-2'
	},
	{
		name: 'Teapot',
		fill: 'M6 10h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z',
		d: 'M6 10h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM17 12h1.5a2 2 0 0 1 0 4H16.5M6 13L3 10.5M9.5 10a2 2 0 0 1 4 0M11.5 6.5V8'
	},
	{
		name: 'Spiral',
		d: 'M12 12a1.5 1.5 0 0 1 3 0 3 3 0 0 1-6 0 4.5 4.5 0 0 1 9 0 6 6 0 0 1-12 0 7.5 7.5 0 0 1 15 0'
	}
];

export const TRIMS = ['None', 'Sparkles', 'Stitched', 'Rivets'];

export const AVATAR_COUNTS = {
	shape: SHAPES.length,
	palette: PALETTES.length,
	pattern: PATTERNS.length,
	emblem: EMBLEMS.length,
	trim: TRIMS.length
} as const;

const ORDER = ['shape', 'palette', 'pattern', 'emblem', 'trim'] as const;

/** The code for an avatar: the five part numbers. */
export function encodeAvatar(a: AvatarParts): string {
	return ORDER.map((k) => a[k]).join('.');
}

/** An avatar code's parts, or null if it isn't one. */
export function parseAvatar(code: unknown): AvatarParts | null {
	if (typeof code !== 'string' || code.length > 24) return null;
	const m = /^(\d{1,2})\.(\d{1,2})\.(\d{1,2})\.(\d{1,2})\.(\d{1,2})$/.exec(code);
	if (!m) return null;
	const nums = m.slice(1).map(Number);
	const parts = Object.fromEntries(ORDER.map((k, i) => [k, nums[i]])) as unknown as AvatarParts;
	for (const k of ORDER) if (parts[k] >= AVATAR_COUNTS[k]) return null;
	return parts;
}

/** A random avatar (a new player's first, and the builder's "Shuffle"). */
export function randomAvatar(rand: () => number = Math.random): string {
	const pick = (n: number) => Math.floor(rand() * n);
	return encodeAvatar({
		shape: pick(SHAPES.length),
		palette: pick(PALETTES.length),
		pattern: pick(PATTERNS.length),
		emblem: pick(EMBLEMS.length),
		trim: pick(2) ? 0 : pick(TRIMS.length)
	});
}
