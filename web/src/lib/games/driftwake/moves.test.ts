import { describe, expect, test } from 'bun:test';
import type { Action } from '#lib/engine/driftwake.js';
import { crewMoves, contractChoices, modeMoves, armoryMoves } from './moves.js';

const legal: Action[] = [
	{ type: 'solo', slot: 1 },
	{ type: 'negotiate', slot: 1 },
	{ type: 'swapContract', slot: 1 },
	{ type: 'buyShipPart', slot: 0 },
	{ type: 'swapShipPart', slot: 0 },
	{ type: 'buyCrew', card: 7 },
	{ type: 'swapCrew', card: 7 }
];
const types = (c: { action: Action }[]) => c.map((x) => x.action.type);

describe('a tapped contract', () => {
	test('offers every way when no mode is on', () => {
		expect(types(contractChoices(legal, 'planning', null, 1))).toEqual([
			'solo',
			'negotiate',
			'swapContract'
		]);
		expect(contractChoices(legal, 'planning', null, 0)).toEqual([]);
	});

	test('offers the way the mode wants, or all of them if it has none there', () => {
		expect(types(contractChoices(legal, 'planning', 'swap', 1))).toEqual(['swapContract']);
		expect(types(contractChoices(legal.slice(0, 1), 'planning', 'swap', 1))).toEqual(['solo']);
	});

	test('lights only where the mode has a move', () => {
		expect(modeMoves(legal.slice(0, 1), 'planning', 'swap', 1)).toEqual([]);
		expect(types(modeMoves(legal, 'planning', 'negotiate', 1))).toEqual(['negotiate']);
	});

	test('a swap is free while staying at base', () => {
		expect(contractChoices(legal, 'stayAtBase', 'swap', 1)[0].label).toBe('Replace it (free)');
		expect(contractChoices(legal, 'planning', 'swap', 1)[0].label).toBe('Swap it for 1 Credits');
	});
});

describe('the Armory', () => {
	test('buys unless a mode says otherwise', () => {
		expect(armoryMoves(legal, null, 0).map((a) => a.type)).toEqual(['buyShipPart']);
		expect(armoryMoves(legal, 'swapArmory', 0).map((a) => a.type)).toEqual(['swapShipPart']);
		expect(armoryMoves(legal, 'clear', 0)).toEqual([]);
		expect(crewMoves(legal, 'clear', 7)).toEqual([]);
		expect(crewMoves(legal, null, 7).map((a) => a.type)).toEqual(['buyCrew']);
		expect(crewMoves(legal, 'swapArmory', 7).map((a) => a.type)).toEqual(['swapCrew']);
	});
});
