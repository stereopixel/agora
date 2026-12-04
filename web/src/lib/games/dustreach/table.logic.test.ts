import { describe, expect, test } from 'bun:test';
import { newsBetween } from './table.logic.js';

const player = (over: object = {}) => ({
	stock: [1, 1, 1, 0] as [number, number, number, number],
	units: [0, 0, 0, 0, 0],
	cards: [] as number[],
	claimed: [] as number[],
	...over
});
const view = (over: object = {}) => ({
	seq: 1,
	turn: 1 as number | null,
	scores: [0, 0],
	players: [player(), player()],
	events: [] as never[],
	...over
});
const ctx = { me: 0, who: (s: number) => ['You', 'Ada'][s], text: () => 'Ada slew a Shambler' };

describe('updates a Dustreach player may keep', () => {
	test('nothing for the first view, or when nothing changed', () => {
		expect(newsBetween(null, view(), ctx)).toEqual([]);
		expect(newsBetween(view(), view({ seq: 2 }), ctx)).toEqual([]);
	});

	test('what another player gained and spent', () => {
		const now = view({
			seq: 2,
			scores: [0, 2],
			players: [player(), player({ stock: [0, 1, 3, 0], cards: [4] })]
		});
		const [item, ...rest] = newsBetween(view(), now, ctx);
		expect(rest).toEqual([]);
		expect(item.lines.map((l) => l.seat)).toEqual([1]);
		expect(item.lines[0].parts.map((p) => [p.label, p.n])).toEqual([
			['coal', -1],
			['gold', 2],
			['help card', 1],
			['points', 2]
		]);
	});

	test('your own spending on your turn is not news', () => {
		const now = view({ seq: 2, players: [player({ stock: [0, 0, 1, 0] }), player()] });
		expect(newsBetween(view({ turn: 0 }), now, ctx)).toEqual([]);
		expect(newsBetween(view({ turn: 1 }), now, ctx)).toHaveLength(1);
	});

	test('a Sleeper claimed or a farm lost names itself', () => {
		const now = view({ seq: 2, events: [{ type: 'claimed', seat: 1, face: 0 }] });
		expect(newsBetween(view(), now, ctx)[0].title).toBe('Ada slew a Shambler');
		// the same events seen again are old
		expect(newsBetween(now, now, ctx)).toEqual([]);
	});
});
