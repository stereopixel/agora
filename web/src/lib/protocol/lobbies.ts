/**
 * What a host keeps of a table that hasn't been dealt yet, so reloading the page (or the browser
 * crashing) doesn't end it: the same room comes back with its setup, its bots and everyone's
 * chair. Written on every change, synchronously, as a reload gives no time for more. Once the
 * game starts, the seat's own record (`store.ts`) takes over.
 */
import { readStored, writeStored } from '#lib/storage.js';
import type { PlayerInfo, RoomInfo } from './messages.js';

export interface LobbyRecord {
	room: RoomInfo;
	/** The host's own secret, so it sits down in its own seat again. */
	clientId: string;
	password: string | null;
	locked: boolean;
	/** Tokens of players the host removed. */
	banned: string[];
	players: PlayerInfo[];
	bots: { name: string; clientId: string }[];
	at: number;
}

export interface LobbyStore {
	load(code: string): LobbyRecord | null;
	save(record: LobbyRecord): void;
	remove(code: string): void;
}

const KEY = 'agora.lobbies';
/** A lobby its host left for longer than this is over. */
export const LOBBY_KEPT_MS = 3600 * 1000;

const isRecord = (r: unknown): r is LobbyRecord => {
	const x = r as LobbyRecord;
	return (
		typeof x === 'object' &&
		x !== null &&
		typeof x.room?.game === 'string' &&
		typeof x.clientId === 'string' &&
		typeof x.at === 'number' &&
		Array.isArray(x.players) &&
		Array.isArray(x.bots) &&
		Array.isArray(x.banned)
	);
};

/** Lobbies kept in this browser's localStorage, by code. */
export function browserLobbies(now: () => number = Date.now): LobbyStore {
	const all = (): Record<string, LobbyRecord> => {
		try {
			const raw = JSON.parse(readStored(KEY) ?? '{}') as Record<string, unknown>;
			return Object.fromEntries(
				Object.entries(raw).filter(([, r]) => isRecord(r) && now() - r.at < LOBBY_KEPT_MS)
			) as Record<string, LobbyRecord>;
		} catch {
			return {};
		}
	};
	const write = (next: Record<string, LobbyRecord>) =>
		writeStored(KEY, Object.keys(next).length ? JSON.stringify(next) : null);
	return {
		load: (code) => all()[code] ?? null,
		save: (r) => write({ ...all(), [r.room.code]: r }),
		remove(code) {
			const next = all();
			if (!(code in next)) return;
			delete next[code];
			write(next);
		}
	};
}
