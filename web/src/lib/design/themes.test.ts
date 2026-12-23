import { describe, expect, test } from 'bun:test';
import { THEMES, themeById, themeStyle } from './themes.js';

describe('table themes', () => {
	test('no theme is the zine: it sets nothing', () => {
		expect(themeById(null)).toBeUndefined();
		expect(themeById('nope')).toBeUndefined();
		expect(themeStyle(undefined)).toBe('');
	});
	test('every theme sets only theme tokens, its colours in light and dark', () => {
		for (const t of THEMES) {
			const style = themeStyle(t);
			expect(style).toContain('--surface: light-dark(');
			const colours = Object.entries(t.vars).filter(([, v]) => JSON.stringify(v).includes('#'));
			for (const [k, v] of colours) expect(Array.isArray(v), `${t.id} ${k}`).toBe(true);
		}
	});
	test('every theme sets the same colours, so none mixes with the zine', () => {
		const colours = (i: number) =>
			Object.keys(THEMES[i].vars).filter((k) => Array.isArray(THEMES[i].vars[k]));
		for (let i = 1; i < THEMES.length; i++) expect(colours(i)).toEqual(colours(0));
	});
	test('a seat colour or a broken value is refused', () => {
		const bad = (vars: Record<string, string>) => () => themeStyle({ id: 'x', label: 'x', vars });
		expect(bad({ '--seat-0': '#000000' })).toThrow();
		expect(bad({ '--surface': 'red; color: x' })).toThrow();
	});
});
