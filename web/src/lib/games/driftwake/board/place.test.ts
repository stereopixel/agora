import { describe, expect, test } from 'bun:test';
import views from '#lib/design/driftwake-views.json' with { type: 'json' };
import type { PublicView } from '#lib/engine/driftwake.js';
import { placeFor, tabs } from './place.js';

const pub = (k: keyof typeof views) => views[k].public as unknown as PublicView;

describe('the scene on the board', () => {
	test('follows the turn: contracts, the terms or the mission, the Armory', () => {
		expect(placeFor(pub('planning'))).toBe('contracts');
		expect(placeFor(pub('negotiate'))).toBe('mission');
		expect(placeFor(pub('execute'))).toBe('mission');
		expect(placeFor(pub('buying'))).toBe('armory');
	});
	test('the middle tab says which it is, and is off with no contract taken', () => {
		const mid = (k: keyof typeof views) => tabs(pub(k))[1];
		expect(mid('negotiate')).toMatchObject({ label: 'Terms', off: false });
		expect(mid('execute')).toMatchObject({ label: 'Mission', off: false });
		expect(mid('planning').off).toBe(true);
	});
});
