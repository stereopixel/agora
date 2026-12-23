import { expect, test } from 'bun:test';
import { readyGuards } from './marks.js';

test('guards ready to act: from any of their four actions, once each', () => {
	expect(
		readyGuards([
			{ type: 'activate', corner: 3 },
			{ type: 'promote', corner: 3 },
			{ type: 'move', from: 5 },
			{ type: 'chase', corner: 6 },
			{ type: 'raise', corner: 9 },
			{ type: 'recruit', corner: null }
		])
	).toEqual([3, 5, 6]);
});
