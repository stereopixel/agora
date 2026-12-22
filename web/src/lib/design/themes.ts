/**
 * Table themes (M16): how a table's panels and rulebook look, as nothing but token values. A
 * theme sets only the plate, paper and rulebook tokens of `app.css`; components read those and
 * never a theme. Smoke is the default (its values are app.css's own); a room skin names its
 * theme (`Skin.theme`), so a skin restyles the whole table. `contrast.test.ts` checks every theme's text pairs.
 */

export interface TableTheme {
	id: string;
	label: string;
	/** Token name (`--plate-fill`) to value. Empty for the default, whose values are app.css's. */
	vars: Record<string, string>;
}

/** The tokens a theme may set: anything else (a seat colour, a game's own colours) is refused. */
const THEME_TOKENS = [
	'--plate',
	'--plate-2',
	'--plate-sunk',
	'--plate-edge',
	'--plate-line',
	'--on-plate',
	'--on-plate-soft',
	'--on-plate-hot',
	'--on-plate-good',
	'--on-plate-danger',
	'--plate-fill',
	'--plate-frame',
	'--plate-radius',
	'--plate-radius-sm',
	'--plate-shadow',
	'--plate-blur',
	'--font-table',
	'--rule-bg',
	'--rule-card',
	'--rule-line',
	'--rule-ink',
	'--rule-soft',
	'--rule-accent',
	'--rule-accent-ink',
	// props: what a premium theme draws on its plates (`Deco.svelte`); unset draws nothing
	'--deco-bar',
	'--deco-bar-h',
	'--deco-bar-box',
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
	'--deco-bar-h': '22px',
	'--deco-bar-box': '55px',
	'--deco-panel': `url(${UI}/gauge.webp) center / contain no-repeat`,
	'--deco-panel-size': '34px',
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
	{ id: 'smoke', label: 'Smoke', vars: {} },
	{
		id: 'paper',
		label: 'Paper',
		vars: {
			'--plate': '#f3ead6',
			'--plate-2': '#e8dcc0',
			'--plate-sunk': '#dccdab',
			'--plate-edge': '#8a7048',
			'--plate-line': '#b99d6b',
			'--on-plate': '#2b2118',
			'--on-plate-soft': '#5a4633',
			'--on-plate-hot': '#7a3a0e',
			'--on-plate-good': '#1d5f31',
			'--on-plate-danger': '#9c2414',
			'--plate-fill': 'rgb(246 238 220 / 0.95)',
			'--plate-frame': '#b99d6b',
			'--plate-radius': '8px',
			'--plate-radius-sm': '4px',
			'--plate-shadow': '0 3px 0 rgb(60 40 15 / 0.35), 0 10px 22px rgb(0 0 0 / 0.25)',
			'--plate-blur': '0px',
			'--rule-bg': '#f6eedb',
			'--rule-card': '#ebdfc2',
			'--rule-line': '#cdb68a',
			'--rule-ink': '#2b2118',
			'--rule-soft': '#614c38',
			'--rule-accent': '#7a3a0e',
			'--rule-accent-ink': '#fff8ea'
		}
	},
	{
		id: 'slate',
		label: 'Slate',
		vars: {
			'--plate': '#121a21',
			'--plate-2': '#1c2832',
			'--plate-sunk': '#0b1116',
			'--plate-edge': '#05090c',
			'--plate-line': '#33505c',
			'--on-plate': '#eaf2f4',
			'--on-plate-soft': '#a6b8c0',
			'--on-plate-hot': '#53d2c6',
			'--on-plate-good': '#8fd18a',
			'--on-plate-danger': '#ff9a85',
			'--plate-fill': 'rgb(18 26 33 / 0.84)',
			'--plate-frame': 'rgb(150 210 220 / 0.28)',
			'--plate-radius': '4px',
			'--plate-radius-sm': '2px',
			'--plate-shadow': '0 0 0 1px rgb(0 0 0 / 0.4), 0 8px 20px rgb(0 0 0 / 0.4)',
			'--plate-blur': '6px',
			'--font-table': 'var(--font-sans)',
			'--rule-bg': '#eef2f3',
			'--rule-card': '#dde6e9',
			'--rule-line': '#c3d0d5',
			'--rule-ink': '#17222a',
			'--rule-soft': '#4b5d66',
			'--rule-accent': '#0f6560',
			'--rule-accent-ink': '#eef2f3'
		}
	},
	{
		// the Low poly skin's: frosted white panels, round corners, sans type, a cool accent
		id: 'facet',
		label: 'Facet',
		vars: {
			'--plate': '#f7f9fb',
			'--plate-2': '#e9eef3',
			'--plate-sunk': '#dde4eb',
			'--plate-edge': '#9aa9b8',
			'--plate-line': '#c5d0da',
			'--on-plate': '#1b2633',
			'--on-plate-soft': '#4a5a6b',
			'--on-plate-hot': '#0d6b78',
			'--on-plate-good': '#1f6b3a',
			'--on-plate-danger': '#a8281a',
			'--plate-fill': 'rgb(250 252 254 / 0.88)',
			'--plate-frame': 'rgb(255 255 255 / 0.9)',
			'--plate-radius': '16px',
			'--plate-radius-sm': '10px',
			'--plate-shadow': '0 1px 0 rgb(255 255 255 / 0.6) inset, 0 10px 28px rgb(20 40 60 / 0.25)',
			'--plate-blur': '14px',
			'--font-table': 'var(--font-sans)',
			'--rule-bg': '#f5f8fa',
			'--rule-card': '#e6edf2',
			'--rule-line': '#cdd8e0',
			'--rule-ink': '#1b2633',
			'--rule-soft': '#4a5a6b',
			'--rule-accent': '#0d6b78',
			'--rule-accent-ink': '#f5f8fa'
		}
	},
	{
		// the Steampunk skin's: dark walnut and leather plates, brass frames, copper accent, props
		id: 'brass',
		label: 'Brass',
		vars: {
			'--plate': '#24170f',
			'--plate-2': '#33221a',
			'--plate-sunk': '#170e08',
			'--plate-edge': '#0c0704',
			'--plate-line': '#7a5a2c',
			'--on-plate': '#f5e8cc',
			'--on-plate-soft': '#d4bf95',
			'--on-plate-hot': '#f0b35a',
			'--on-plate-good': '#a3d48c',
			'--on-plate-danger': '#ff9f88',
			'--plate-fill': 'rgb(36 23 15 / 0.92)',
			'--plate-frame': 'rgb(201 158 82 / 0.85)',
			'--plate-radius': '6px',
			'--plate-radius-sm': '3px',
			'--plate-shadow':
				'inset 0 1px 0 rgb(255 220 150 / 0.22), inset 0 0 0 2px rgb(30 18 8 / 0.7), 0 10px 26px rgb(0 0 0 / 0.45)',
			'--plate-blur': '4px',
			'--rule-bg': '#f2e7cf',
			'--rule-card': '#e6d6b2',
			'--rule-line': '#c3a771',
			'--rule-ink': '#2a1c10',
			'--rule-soft': '#5a4228',
			'--rule-accent': '#7c3612',
			'--rule-accent-ink': '#f8efdc',
			...BRASS_PROPS
		}
	}
];

export const DEFAULT_THEME = THEMES[0];

export function themeById(id: string | null | undefined): TableTheme {
	return THEMES.find((t) => t.id === id) ?? DEFAULT_THEME;
}

const ALLOWED = new Set<string>(THEME_TOKENS);

/** The inline style that applies a theme; a token outside `THEME_TOKENS` throws. */
export function themeStyle(theme: TableTheme): string {
	return Object.entries(theme.vars)
		.map(([k, v]) => {
			if (!ALLOWED.has(k)) throw new Error(`theme ${theme.id} sets ${k}, not a theme token`);
			if (/[;{}]/.test(v)) throw new Error(`theme ${theme.id}: bad value for ${k}`);
			return `${k}: ${v}`;
		})
		.join('; ');
}
