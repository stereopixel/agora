import { describe, expect, test } from 'bun:test';
import type { Action } from '#lib/engine/driftwake.js';
import { barButtons, type BarContext } from './bar.js';

const none: BarContext = {
	confirm: null,
	composing: false,
	offered: false,
	chooser: false,
	legal: [],
	buttons: [],
	variants: null
};
const words = (c: Partial<BarContext>) => barButtons({ ...none, ...c }).map((b) => b.label);

const accept: Action = { type: 'accept', id: 1 };
const decline: Action = { type: 'decline', id: 1 };
const propose: Action = { type: 'propose', shares: [] };
const invited = {
	legal: [accept, decline, propose],
	buttons: [
		{ label: 'Agree', action: accept },
		{ label: 'Decline', action: decline, quiet: true }
	]
};

describe('every answer to what is asked sits in the one bar', () => {
	test('agree, decline and a counter-offer together, the main one last', () => {
		expect(words(invited)).toEqual(['Decline', 'Propose terms', 'Agree']);
	});

	test('staying at base is offered there while you plan', () => {
		expect(words({ legal: [{ type: 'stayAtBase' }] })).toEqual(['Stay at base']);
	});

	test('a move in hand leaves only taking it back and sending it', () => {
		expect(words({ ...invited, confirm: 'Agree' })).toEqual(['Undo', 'Agree']);
	});

	test('terms being composed are sent or dropped there, once they name an ally', () => {
		const open = barButtons({ ...none, ...invited, composing: true });
		expect(open.map((b) => [b.label, !!b.off])).toEqual([
			['Cancel', false],
			['Propose', true]
		]);
		expect(barButtons({ ...none, composing: true, offered: true })[1].off).toBe(false);
	});

	test('a chooser you opened is closed there', () => {
		expect(words({ ...invited, chooser: true })).toEqual(['Cancel']);
	});
});
