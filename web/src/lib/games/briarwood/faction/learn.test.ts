import { describe, expect, test } from 'bun:test';
import kit from '../../../../../static/art/briarwood/storybook/kit.json';
import { WARRIORS } from '../data.js';
import { LEARN } from './learn.js';

const ALL = [
	'marquise',
	'eyrie',
	'alliance',
	'vagabond',
	'cult',
	'company',
	'corvid',
	'duchy',
	'vagabond2'
] as const;

describe('the Learn face of a faction card', () => {
	test('every faction has how it plays, how it scores, its pieces and its setup', () => {
		for (const f of ALL) {
			const l = LEARN[f]!;
			expect(l.play.length).toBeGreaterThanOrEqual(2);
			expect(l.scores.length).toBeGreaterThanOrEqual(2);
			expect(l.pieces.length).toBeGreaterThanOrEqual(3);
			expect(l.setup.length).toBeGreaterThanOrEqual(3);
		}
	});

	test('warrior counts match the box (R5.0)', () => {
		for (const f of [
			'marquise',
			'eyrie',
			'alliance',
			'cult',
			'company',
			'corvid',
			'duchy'
		] as const)
			expect(LEARN[f]!.pieces.find((p) => p.label === 'warriors')!.count).toBe(WARRIORS[f]);
	});

	test('every faction shows its warriors (or pawn) and its buildings or tokens as pictures', () => {
		for (const f of ALL)
			expect(LEARN[f]!.pieces.filter((p) => p.art).length).toBeGreaterThanOrEqual(2);
	});

	test('every picture it names exists', () => {
		const art = Object.values(LEARN).flatMap((l) => l!.pieces.flatMap((p) => p.art ?? []));
		for (const a of art) expect(kit.pieces).toHaveProperty(a);
	});
});
