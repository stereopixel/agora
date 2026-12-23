import { describe, expect, test } from 'bun:test';
import type { Feature, PublicView } from '#lib/engine/marchwall.js';
import { confirmLabel, turnWords, type TurnState } from './status.js';

const road: Feature = { kind: 'road', members: [], tiles: 2, gaps: 0, points: 2, holders: [] };
const c = { piece: { road: 0 }, feature: road, open: true };
const s: TurnState = {
	pub: { supply: [3] } as PublicView,
	me: 0,
	myMove: true,
	drafted: true,
	fits: 2,
	verdict: null,
	choice: null,
	choices: [c]
};

describe('what the bar says', () => {
	test('place, then what a follower could do, then the one picked', () => {
		expect(turnWords({ ...s, drafted: false }).headline).toBe('Place your tile');
		expect(turnWords(s).hint).toBe('Send a follower too, or keep it home.');
		expect(turnWords({ ...s, choice: c }).headline).toBe('Send a traveller with it?');
	});
	test('why no follower can go', () => {
		const none = { ...s, choices: [{ ...c, open: false }] };
		expect(turnWords(none).hint).toBe('Nothing on this tile is free to claim.');
		expect(turnWords({ ...none, pub: { supply: [0] } as PublicView }).hint).toBe(
			'All your followers are out.'
		);
	});
	test('the button names all it does and what it pays', () => {
		expect(confirmLabel(s)).toBe('Place tile');
		expect(confirmLabel({ choice: c, verdict: null })).toBe('Place and send a traveller · +2');
		expect(confirmLabel({ choice: c, verdict: { headline: '', hint: '', gain: 4 } }, true)).toBe(
			'Place and send · +6'
		);
	});
});
