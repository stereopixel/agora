import { describe, expect, test } from 'bun:test';
import type { Action } from '#lib/engine/driftwake.js';
import { answers } from './asked.logic.js';

const a: Action = { type: 'bonusKeep', keep: true };
const b: Action = { type: 'bonusKeep', keep: false };

describe('the "no" answer to a question sits in the prompt bar', () => {
	test('the other ways stay listed, the no beside Undo and Confirm', () => {
		const out = answers({
			title: 'Keep it?',
			choices: [
				{ label: 'Keep it', action: a },
				{ label: 'Put it back', action: b, no: true }
			]
		});
		expect(out.list?.choices.map((c) => c.label)).toEqual(['Keep it']);
		expect(out.buttons).toEqual([{ label: 'Put it back', action: b, quiet: true }]);
	});

	test('with nothing else to pick there is no list, only the button', () => {
		const out = answers({
			title: 'Claim',
			choices: [{ label: 'Claim none', action: b, no: true }]
		});
		expect(out.list).toBeNull();
		expect(out.buttons).toEqual([{ label: 'Claim none', action: b, quiet: false }]);
	});

	test('nothing asked, nothing offered', () => {
		expect(answers(null)).toEqual({ list: null, buttons: [] });
	});
});
