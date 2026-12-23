import { expect, test } from 'bun:test';
import { gameTrend } from './trend.js';

const turn = (a: number, b: number) => ({ points: [a, b], got: [a * 2, b * 2] });
const rolls = [0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0];
const pub = {
	seats: 2,
	island: 'standard' as const,
	finalPoints: [10, 4],
	tally: { turns: [turn(2, 2), turn(2, 3), turn(9, 3)], rolls }
};

test('one point a round, the last with hidden relics counted', () => {
	const t = gameTrend(pub)!;
	expect(t.labels).toEqual(['1', '2']);
	expect(t.values).toEqual([
		[2, 10],
		[3, 4]
	]);
	expect(t.more![0].values[0]).toEqual([4, 18]);
});
test('the dice against what is likely', () => {
	const { counts } = gameTrend(pub)!;
	expect(counts!.values[5]).toBe(3);
	expect(counts!.expected![5]).toBeCloseTo(0.5);
});
test('with second turns, a round is twice as many turns', () => {
	expect(gameTrend({ ...pub, island: 'large' })!.labels).toEqual(['1']);
});
test('nothing while the game goes on', () => {
	expect(gameTrend({ ...pub, tally: null })).toBeNull();
});
