import { describe, expect, test } from 'bun:test';
import { parseChoice } from './look.svelte.js';

const parse = (v: unknown) => parseChoice('marchwall', JSON.stringify(v));

describe('a saved look', () => {
	test('one saved while a skin was tiles and theme in one keeps both', () => {
		expect(parse({ style: 'marchwall-steampunk' })).toEqual({
			style: 'marchwall-steampunk',
			theme: 'marchwall-steampunk-theme'
		});
		expect(parse({ style: 'marchwall-storybook' })).toEqual({ style: 'marchwall-storybook' });
	});
	test('one half chosen on purpose stays one half', () => {
		const half = { style: 'marchwall-steampunk', theme: '' };
		expect(parse(half)).toEqual(half);
	});
	test('another game, a wrong slot, an unknown skin or broken text is dropped', () => {
		expect(parse({ style: 'quayside-storybook', theme: 'marchwall-lowpoly' })).toEqual({});
		expect(parse({ style: 'nope' })).toEqual({});
		expect(parseChoice('marchwall', '{broken')).toEqual({});
		expect(parseChoice('marchwall', null)).toEqual({});
	});
});
