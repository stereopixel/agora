import { expect, test } from 'bun:test';
import { canBuildLine } from './prompt.js';

test('your turn says what you can afford', () => {
	expect(canBuildLine([])).toBe('Nothing you can afford yet');
	expect(canBuildLine(['Road'])).toBe('You can afford: road');
	expect(canBuildLine(['Road', 'Settlement', 'City'])).toBe(
		'You can afford: road, settlement or city'
	);
	expect(canBuildLine(['a', 'b', 'c', 'd'])).toBe('4 things you can afford');
});
