import { describe, expect, test } from 'bun:test';
import { turnTrack } from './track.js';

const states = (t: ReturnType<typeof turnTrack>) => t.map((p) => p.state ?? '-');

describe('turnTrack', () => {
	test('placing lights the first step, for you and while others play', () => {
		expect(states(turnTrack('placing', 'place'))).toEqual(['now', '-', '-']);
		expect(states(turnTrack('placing', null))).toEqual(['now', '-', '-']);
	});
	test('choosing a follower: the tile is down', () => {
		expect(states(turnTrack('placing', 'deploy'))).toEqual(['done', 'now', '-']);
	});
	test('no track outside play', () => {
		expect(turnTrack('drawing', null)).toEqual([]);
		expect(turnTrack('finished', null)).toEqual([]);
	});
});
