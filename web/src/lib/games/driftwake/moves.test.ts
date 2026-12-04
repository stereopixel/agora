import { describe, expect, test } from 'bun:test';
import type { Action } from '#lib/engine/driftwake.js';
import { crewMoves, jobChoices, modeMoves, yardMoves } from './moves.js';

const legal: Action[] = [
	{ type: 'solo', slot: 1 },
	{ type: 'negotiate', slot: 1 },
	{ type: 'swapJob', slot: 1 },
	{ type: 'buyModule', slot: 0 },
	{ type: 'swapModule', slot: 0 },
	{ type: 'buyCrew', card: 7 },
	{ type: 'swapCrew', card: 7 }
];
const types = (c: { action: Action }[]) => c.map((x) => x.action.type);

describe('a tapped job', () => {
	test('offers every way when no mode is on', () => {
		expect(types(jobChoices(legal, 'planning', null, 1))).toEqual(['solo', 'negotiate', 'swapJob']);
		expect(jobChoices(legal, 'planning', null, 0)).toEqual([]);
	});

	test('offers the way the mode wants, or all of them if it has none there', () => {
		expect(types(jobChoices(legal, 'planning', 'swap', 1))).toEqual(['swapJob']);
		expect(types(jobChoices(legal.slice(0, 1), 'planning', 'swap', 1))).toEqual(['solo']);
	});

	test('lights only where the mode has a move', () => {
		expect(modeMoves(legal.slice(0, 1), 'planning', 'swap', 1)).toEqual([]);
		expect(types(modeMoves(legal, 'planning', 'negotiate', 1))).toEqual(['negotiate']);
	});

	test('a swap is free while holding dock', () => {
		expect(jobChoices(legal, 'holdDock', 'swap', 1)[0].label).toBe('Replace it (free)');
		expect(jobChoices(legal, 'planning', 'swap', 1)[0].label).toBe('Swap it for 1 Scrip');
	});
});

describe('the Yard', () => {
	test('buys unless a mode says otherwise', () => {
		expect(yardMoves(legal, null, 0).map((a) => a.type)).toEqual(['buyModule']);
		expect(yardMoves(legal, 'swapYard', 0).map((a) => a.type)).toEqual(['swapModule']);
		expect(yardMoves(legal, 'clear', 0)).toEqual([]);
		expect(crewMoves(legal, 'clear', 7)).toEqual([]);
		expect(crewMoves(legal, null, 7).map((a) => a.type)).toEqual(['buyCrew']);
		expect(crewMoves(legal, 'swapYard', 7).map((a) => a.type)).toEqual(['swapCrew']);
	});
});
