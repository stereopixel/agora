import { describe, expect, test } from 'bun:test';
import type { Action } from '#lib/engine/driftwake.js';
import { barButtons, type BarContext } from './bar.js';

const pass: Action = { type: 'pass', to: null };
const done: Action = { type: 'done' };
const accept: Action = { type: 'accept', id: 1 };
const at = (c: Partial<BarContext>) =>
	barButtons({
		confirm: null,
		chooser: false,
		subject: [],
		terms: null,
		legal: [],
		buttons: [],
		handOn: null,
		...c
	});

describe('the bar', () => {
	test('a move in hand is undone or confirmed, nothing else', () => {
		const b = at({ confirm: 'Play', legal: [pass], buttons: [{ label: 'Done', action: pass }] });
		expect(b.map((x) => x.do)).toEqual(['undo', 'confirm']);
		expect(b.at(-1)!.label).toBe('Play');
	});
	test("proposing is quiet while someone's terms wait for your answer", () => {
		const own = at({ terms: true, legal: [{ type: 'propose', shares: [] }] });
		const asked = at({ terms: true, legal: [{ type: 'propose', shares: [] }, accept] });
		expect(own.find((x) => x.do === 'propose')!.quiet).toBeFalsy();
		expect(asked.find((x) => x.do === 'propose')!.quiet).toBe(true);
	});
	test('terms that name no one cannot be proposed', () => {
		expect(at({ terms: false }).find((x) => x.do === 'propose')!.off).toBe(true);
	});
	test('every answer has its own label', () => {
		const labels = at({ legal: [done], buttons: [{ label: 'Done', action: done }] }).map(
			(x) => x.label
		);
		expect(new Set(labels).size).toBe(labels.length);
	});
});
