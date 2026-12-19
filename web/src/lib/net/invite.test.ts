import { describe, expect, test } from 'bun:test';
import { inviteQuery, parseInvite } from './invite.js';

const read = (query: string) => parseInvite(new URLSearchParams(query));

describe('invite links', () => {
	test('carry only the normalized room code', () => {
		expect(inviteQuery('k7q-xm')).toBe('code=K7QXM');
		expect(inviteQuery({ code: 'K7QXM' })).toBe('code=K7QXM');
		expect(read('code=k7q-xm')).toEqual({ code: 'K7QXM' });
	});

	test('ignore any legacy game or config parameters', () => {
		expect(read('code=K7QXM&game=emberholm&seats=4&ashfleet=true')).toEqual({ code: 'K7QXM' });
	});

	test('empty when no code is present', () => {
		expect(read('')).toEqual({ code: '' });
	});
});
