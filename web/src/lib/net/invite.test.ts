import { describe, expect, test } from 'bun:test';
import { inviteQuery, parseInvite } from './invite.js';

const read = (query: string) => parseInvite(new URLSearchParams(query));

describe('invite links', () => {
	test('carry the game, table size and settings', () => {
		const q = inviteQuery({ code: 'K7QXM', game: 'hearts', seats: 4, config: { targetScore: 50 } });
		expect(read(q)).toEqual({
			code: 'K7QXM',
			game: 'hearts',
			seats: 4,
			config: { targetScore: 50 }
		});
	});

	test('keep expansions', () => {
		const config = { ashfleet: true, tidewild: null };
		const q = inviteQuery({ code: 'K7QXM', game: 'emberholm', seats: 4, config });
		expect(read(q).config).toMatchObject({ ashfleet: true });
	});

	test('a bare code knows nothing about the table', () => {
		expect(read('code=k7q-xm')).toEqual({
			code: 'K7QXM',
			game: null,
			seats: undefined,
			config: {}
		});
		expect(inviteQuery({ code: 'K7QXM' })).toBe('code=K7QXM');
	});

	test('ignore a game or table size that does not exist', () => {
		expect(read('code=K7QXM&game=chess&seats=4').game).toBeNull();
		expect(read('code=K7QXM&game=hearts&seats=9').seats).toBeUndefined();
	});
});
