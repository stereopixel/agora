import { describe, expect, test } from 'bun:test';
import { DEFAULT_THEME, THEMES, themeById, themeStyle } from './themes.js';

describe('table themes', () => {
	test('Smoke is the default and keeps app.css values', () => {
		expect(DEFAULT_THEME.id).toBe('smoke');
		expect(themeStyle(DEFAULT_THEME)).toBe('');
		expect(themeById('nope')).toBe(DEFAULT_THEME);
	});
	test('every theme sets only theme tokens', () => {
		for (const t of THEMES) expect(() => themeStyle(t)).not.toThrow();
		expect(themeStyle(themeById('paper'))).toContain('--plate-fill: rgb(246 238 220 / 0.95)');
	});
	test('a seat colour or a broken value is refused', () => {
		expect(() => themeStyle({ id: 'x', label: 'x', vars: { '--seat-0': '#000000' } })).toThrow();
		expect(() =>
			themeStyle({ id: 'x', label: 'x', vars: { '--plate': 'red; color: x' } })
		).toThrow();
	});
});
