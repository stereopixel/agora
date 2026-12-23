import { describe, expect, test } from 'bun:test';
import {
	notifyTag,
	notifyText,
	shouldNotify,
	unsupportedReason,
	type NotifyState
} from './turn.js';

const base: NotifyState = {
	table: { code: 'ABCD', title: 'Quayside' },
	pref: true,
	permission: 'granted',
	hidden: true,
	focused: false
};

describe('shouldNotify', () => {
	test('notifies a player who is away from an online table', () => {
		expect(shouldNotify(base)).toBe(true);
		expect(shouldNotify({ ...base, hidden: false, focused: false })).toBe(true);
	});
	test('never while the player is looking', () => {
		expect(shouldNotify({ ...base, hidden: false, focused: true })).toBe(false);
	});
	test('never without a live table (practice, tutorial)', () => {
		expect(shouldNotify({ ...base, table: null })).toBe(false);
	});
	test('never with the setting off or without permission', () => {
		expect(shouldNotify({ ...base, pref: false })).toBe(false);
		expect(shouldNotify({ ...base, permission: 'default' })).toBe(false);
		expect(shouldNotify({ ...base, permission: 'denied' })).toBe(false);
		expect(shouldNotify({ ...base, permission: 'unsupported' })).toBe(false);
	});
});

test('names the game and the table', () => {
	expect(notifyText({ code: 'ABCD', title: 'Quayside' })).toEqual({
		title: "It's your move",
		body: 'Quayside · table ABCD'
	});
	expect(notifyTag('ABCD')).toBe('agora-turn-ABCD');
});

test('explains where notifications cannot work', () => {
	expect(unsupportedReason({ notification: true, ios: false, standalone: false })).toBeNull();
	expect(unsupportedReason({ notification: false, ios: true, standalone: false })).toMatch(
		/Home Screen/
	);
	expect(unsupportedReason({ notification: true, ios: true, standalone: true })).toBeNull();
	expect(unsupportedReason({ notification: false, ios: false, standalone: false })).toMatch(
		/can't/
	);
});
