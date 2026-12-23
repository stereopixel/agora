import { afterEach, beforeEach, expect, test } from 'bun:test';
import { browserLobbies, LOBBY_KEPT_MS, type LobbyRecord } from './lobbies.js';

const had = globalThis.localStorage;
beforeEach(() => {
	const kept = new Map<string, string>();
	globalThis.localStorage = {
		getItem: (k: string) => kept.get(k) ?? null,
		setItem: (k: string, v: string) => void kept.set(k, v),
		removeItem: (k: string) => void kept.delete(k)
	} as unknown as Storage;
});
afterEach(() => {
	globalThis.localStorage = had;
});

const record = (code: string, at: number): LobbyRecord => ({
	room: { code, id: 'ab', game: 'quayside', seats: 4, config: {} },
	clientId: 'me',
	password: null,
	locked: false,
	banned: [],
	players: [],
	bots: [],
	at
});

test('lobbies are kept by code, for an hour, and forgotten when asked', () => {
	let now = 1_000_000;
	const store = browserLobbies(() => now);
	store.save(record('AAAAA', now));
	store.save(record('BBBBB', now));
	expect(store.load('AAAAA')?.room.code).toBe('AAAAA');
	store.remove('AAAAA');
	expect(store.load('AAAAA')).toBeNull();
	now += LOBBY_KEPT_MS;
	expect(store.load('BBBBB')).toBeNull();
});

test('anything odd in storage reads as nothing kept', () => {
	const store = browserLobbies();
	for (const raw of ['nonsense', '[]', 'null', '{"AAAAA":{"room":1}}']) {
		localStorage.setItem('agora.lobbies', raw);
		expect(store.load('AAAAA')).toBeNull();
		store.save(record('BBBBB', Date.now()));
		expect(store.load('BBBBB')).not.toBeNull();
	}
});
