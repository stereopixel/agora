/**
 * Table themes: how a table's panels, bar, overlays and rulebook look, as nothing but token
 * values. A theme sets the design system's own colour tokens (`app.css`), each a light and a dark
 * value, so it follows the player's light or dark setting; `table-theme` in app.css works out the
 * rest from them (rules, shadows, the rulebook's page). Components never read a theme.
 *
 * No theme is the site's own look, the zine: that is the free default. A theme is a skin of its
 * own (`Skin.theme`, the `theme` slot of `skins/catalog.ts`), equipped apart from the art, so any
 * tiles go with any theme. `contrast.test.ts` checks every theme's text in both modes.
 */

/** A value for light and for dark, or one for both. */
export type ThemeValue = string | readonly [light: string, dark: string];

export interface TableTheme {
	id: string;
	label: string;
	/** Token name (`--surface`) to its value. */
	vars: Record<string, ThemeValue>;
}

/** The tokens a theme may set: anything else (a seat colour, a game's own colours) is refused. */
const THEME_TOKENS = [
	'--bg',
	'--surface',
	'--surface-2',
	'--sunken',
	'--ink',
	'--ink-soft',
	'--ink-faint',
	'--line',
	'--line-strong',
	'--rule',
	'--shadow-ink',
	'--kraft',
	'--ochre-soft',
	'--accent',
	'--accent-hover',
	'--accent-ink',
	'--accent-soft',
	'--link',
	'--danger',
	'--danger-soft',
	'--good',
	'--good-soft',
	// shape
	'--ui-radius',
	'--ui-radius-lg',
	'--ui-radius-panel',
	'--face-head',
	// props: what a premium theme draws on its panels (`Deco.svelte`); unset draws nothing
	'--deco-bar',
	'--deco-bar-h',
	'--deco-bar-box',
	'--deco-bar-pad',
	'--deco-panel',
	'--deco-panel-size',
	'--deco-rule',
	'--deco-rule-size',
	'--deco-steam'
] as const;

/** The Brass theme's props: the painted sheet `art/kit/ui_props.py` builds (`/art/ui/steampunk/`). */
const UI = '/art/ui/steampunk';
const BRASS_PROPS: Record<string, string> = {
	// the elbows hang down past the pipe (the box is taller than the pipe; their arm is the pipe's thickness)
	'--deco-bar': `url(${UI}/elbow-left.webp) left top / auto 100% no-repeat, url(${UI}/elbow-right.webp) right top / auto 100% no-repeat, url(${UI}/pipe.webp) left top / auto var(--deco-bar-h) repeat-x`,
	'--deco-bar-h': '16px',
	'--deco-bar-box': '40px',
	'--deco-bar-pad': '12px',
	'--deco-panel': `url(${UI}/gauge.webp) center / contain no-repeat`,
	'--deco-panel-size': '28px',
	'--deco-rule': ['tl', 'tr', 'bl', 'br']
		.map(
			(c, i) =>
				`url(${UI}/bracket-${c}.webp) ${['left top', 'right top', 'left bottom', 'right bottom'][i]} / 40px 40px no-repeat`
		)
		.join(', '),
	'--deco-rule-size': '40px',
	'--deco-steam': 'rgb(255 250 238 / 0.85)'
};

export const THEMES: TableTheme[] = [
	{
		// cool paper and glass, round corners, a teal accent: made to go with the Low poly tiles
		id: 'facet',
		label: 'Facet',
		vars: {
			'--bg': ['#eef3f7', '#0f1720'],
			'--surface': ['#fcfdff', '#182431'],
			'--surface-2': ['#dfe8ef', '#223241'],
			'--sunken': ['#cfdbe5', '#0a1017'],
			'--ink': ['#16222e', '#eaf2f8'],
			'--ink-soft': ['#44566a', '#b3c3d1'],
			'--ink-faint': ['#4d5f73', '#9fb1c0'],
			'--line': ['#cbd7e1', '#2b3c4c'],
			'--line-strong': ['#8fa2b4', '#4c6377'],
			'--rule': ['#2b4257', '#9fc4d6'],
			'--shadow-ink': ['#a9bfd0', '#04080c'],
			'--kraft': ['#dfe8ef', '#223241'],
			'--ochre-soft': ['#d9f2f1', '#12383f'],
			'--accent': ['#0d6b78', '#4fd0dc'],
			'--accent-hover': ['#095460', '#7fe0e8'],
			'--accent-ink': ['#ffffff', '#04252a'],
			'--accent-soft': ['#d5eef0', '#12383f'],
			'--link': ['#2456c4', '#8fb8ff'],
			'--danger': ['#b3261e', '#ff8a78'],
			'--danger-soft': ['#fbe4e1', '#3d1d1a'],
			'--good': ['#1a6640', '#5fd39a'],
			'--good-soft': ['#dcf3e6', '#12342a'],
			'--ui-radius': '0.75rem',
			'--ui-radius-lg': '0.9rem',
			'--ui-radius-panel': '1rem',
			'--face-head': 'var(--font-sans)'
		}
	},
	{
		// parchment by day, walnut and brass by night, with painted props: for the Steampunk tiles
		id: 'brass',
		label: 'Brass',
		vars: {
			'--bg': ['#f0e3c8', '#1a100a'],
			'--surface': ['#fbf3df', '#281a11'],
			'--surface-2': ['#e6d3ab', '#35241a'],
			'--sunken': ['#d8c08e', '#100906'],
			'--ink': ['#2a1a0e', '#f7ead0'],
			'--ink-soft': ['#5c432a', '#d6c199'],
			'--ink-faint': ['#674d32', '#bca77e'],
			'--line': ['#d3bd91', '#47321f'],
			'--line-strong': ['#a08352', '#7a5a2c'],
			'--rule': ['#5a3a1c', '#c99e52'],
			'--shadow-ink': ['#5a3a1c', '#080402'],
			'--kraft': ['#e6d3ab', '#35241a'],
			'--ochre-soft': ['#f6dfa0', '#4a3210'],
			'--accent': ['#8f3d12', '#f0a24a'],
			'--accent-hover': ['#732e0a', '#ffba6e'],
			'--accent-ink': ['#fff7e6', '#2a1404'],
			'--accent-soft': ['#f1d9bd', '#4a2c12'],
			'--link': ['#1f5560', '#8fc7d0'],
			'--danger': ['#a3210f', '#ff9a80'],
			'--danger-soft': ['#f6dacd', '#43190f'],
			'--good': ['#2c5a24', '#a3d48c'],
			'--good-soft': ['#e2ecc9', '#24331a'],
			'--ui-radius': '0.25rem',
			'--ui-radius-lg': '0.3rem',
			'--ui-radius-panel': '0.375rem',
			'--face-head': 'var(--font-display)',
			...BRASS_PROPS
		}
	}
];

export const themeById = (id: string | null | undefined): TableTheme | undefined =>
	THEMES.find((t) => t.id === id);

const ALLOWED = new Set<string>(THEME_TOKENS);

/** The inline style that applies a theme; a token outside `THEME_TOKENS` throws. */
export function themeStyle(theme: TableTheme | undefined): string {
	return Object.entries(theme?.vars ?? {})
		.map(([k, v]) => {
			if (!ALLOWED.has(k)) throw new Error(`theme ${theme!.id} sets ${k}, not a theme token`);
			const value = typeof v === 'string' ? v : `light-dark(${v[0]}, ${v[1]})`;
			if (/[;{}]/.test(value)) throw new Error(`theme ${theme!.id}: bad value for ${k}`);
			return `${k}: ${value}`;
		})
		.join('; ');
}
