import { expect, test } from 'bun:test';
import type { PublicView } from '#lib/engine/emberholm.js';
import { canBuildLine, placesCity, statusOf, type PromptCtx } from './prompt.js';

test('your turn says what you can afford', () => {
	expect(canBuildLine([])).toBe('Nothing you can afford yet');
	expect(canBuildLine(['Road'])).toBe('You can afford: road');
	expect(canBuildLine(['Road', 'Settlement', 'City'])).toBe(
		'You can afford: road, settlement or city'
	);
	expect(canBuildLine(['a', 'b', 'c', 'd'])).toBe('4 things you can afford');
});

test("the opening names what is placed: Ashfleet's second is a city", () => {
	const pub = (openingStep: number, ash: boolean) =>
		({
			phase: 'opening',
			openingStep,
			seats: 4,
			current: 1,
			ashfleet: ash ? {} : null
		}) as PublicView;
	expect([3, 4].map((s) => placesCity(pub(s, true)))).toEqual([false, true]);
	expect(placesCity(pub(4, false))).toBe(false);
	const says = (p: PublicView, opening: boolean) =>
		statusOf({
			pub: p,
			opening,
			myTurn: opening,
			openingCorner: null,
			name: () => 'Ada'
		} as unknown as PromptCtx).text;
	expect(says(pub(5, true), true)).toBe('Place your city');
	expect(says(pub(5, true), false)).toBe('Ada is placing a city');
	expect(says(pub(5, false), true)).toBe('Place your second settlement');
	expect(says(pub(1, true), true)).toBe('Place your first settlement');
});
