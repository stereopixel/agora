import { expect, test } from 'bun:test';
import type { Choice } from './table.logic.js';
import { marksFor } from './marks.js';

const c = (road: number, open: boolean) => ({ piece: { road }, open, feature: {} }) as Choice;

test('first the spaces march, then the free spots of the tile laid, then nothing', () => {
	const o = { myMove: true, drafted: false, choices: [c(0, true), c(1, false)], chosen: false };
	expect(marksFor(o)).toEqual({ spaces: 'march', spots: new Set() });
	expect(marksFor({ ...o, drafted: true })).toEqual({ spaces: 'still', spots: new Set(['road0']) });
	expect(marksFor({ ...o, drafted: true, chosen: true }).spots.size).toBe(0);
});
test('nothing is marked when it is not your move', () => {
	expect(marksFor({ myMove: false, drafted: false, choices: [], chosen: false }).spaces).toBe(
		'none'
	);
});
