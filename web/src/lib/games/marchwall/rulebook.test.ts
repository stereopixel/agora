import { describe, expect, test } from 'bun:test';
import { LAYOUTS } from '#lib/engine/marchwall.js';
import { layoutOf } from './rulebook.js';

describe('rulebook pictures', () => {
	test('finds a tile by id, and refuses one that does not exist', () => {
		expect(LAYOUTS[layoutOf('priory')].priory).toBe(true);
		expect(() => layoutOf('castle')).toThrow();
	});
});
