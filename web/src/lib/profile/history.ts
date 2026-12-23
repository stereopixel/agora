/**
 * Games this browser finished, in IndexedDB (`agora-history`), kept until the player clears them:
 * the source of the profile's stats, recent games and cross-game achievements. Nothing here is
 * ever sent anywhere.
 */
import type { GameId } from '#lib/engine/index.js';
import { ACHIEVEMENTS } from './achievements.js';

export interface HistorySeat {
	name: string;
	avatar: string;
	bot: boolean;
	/** The game's score for the seat (points, money…), as shown in results. */
	score: number | null;
	place: number;
}

export interface HistoryEntry {
	/** The table's log digest: one entry per game, however often it's recorded. */
	id: string;
	game: GameId;
	/** The expansions played (`GameExpansion.id`s); empty for the base game. */
	expansions: string[];
	/** Ms since the epoch, at the end. */
	at: number;
	/** Ms from the deal to the end. */
	length: number;
	practice: boolean;
	me: number;
	seats: HistorySeat[];
	/** won: first place; placed: finished lower; left: this seat forfeited; void: no contest. */
	result: 'won' | 'placed' | 'left' | 'void';
	/** Achievements the engine judged this seat earned. */
	earned: string[];
}

const DB = 'agora-history';
const STORE = 'games';

function open(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB, 1);
		req.onupgradeneeded = () => {
			const s = req.result.createObjectStore(STORE, { keyPath: 'id' });
			s.createIndex('at', 'at');
		};
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

async function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>) {
	const db = await open();
	try {
		return await new Promise<T>((resolve, reject) => {
			const req = run(db.transaction(STORE, mode).objectStore(STORE));
			req.onsuccess = () => resolve(req.result);
			req.onerror = () => reject(req.error);
		});
	} finally {
		db.close();
	}
}

export async function recordGame(entry: HistoryEntry) {
	try {
		await tx('readwrite', (s) => s.put(entry));
	} catch {
		// Storage blocked: the game just isn't remembered.
	}
}

/** Newest first. */
export async function listGames(): Promise<HistoryEntry[]> {
	try {
		const all = await tx('readonly', (s) => s.getAll() as IDBRequest<HistoryEntry[]>);
		return all.sort((a, b) => b.at - a.at);
	} catch {
		return [];
	}
}

export async function clearGames() {
	try {
		await tx('readwrite', (s) => s.clear());
	} catch {
		// Nothing to clear.
	}
}

export async function importGames(entries: HistoryEntry[]) {
	for (const e of entries) if (isEntry(e)) await recordGame(e);
}

export function isEntry(e: unknown): e is HistoryEntry {
	const x = e as HistoryEntry;
	return (
		typeof x === 'object' &&
		x !== null &&
		typeof x.id === 'string' &&
		typeof x.game === 'string' &&
		typeof x.at === 'number' &&
		Array.isArray(x.seats) &&
		Array.isArray(x.earned)
	);
}

export interface GameStats {
	game: GameId;
	played: number;
	won: number;
	/** 0–1, or null with nothing played. */
	rate: number | null;
	/** Longest run of wins, and the current one. */
	bestStreak: number;
	streak: number;
	/** Mean place (1 = first). */
	meanPlace: number | null;
}

/** Whether a game counts: with other people, and played to a result. */
export const counts = (e: HistoryEntry) => !e.practice && e.result !== 'void';

/** Stats per game, from games with other people (practice games are counted apart). */
export function statsFor(entries: HistoryEntry[], game: GameId): GameStats {
	const games = entries.filter((e) => e.game === game && counts(e));
	const won = games.filter((e) => e.result === 'won').length;
	let best = 0;
	let run = 0;
	for (const e of [...games].reverse()) {
		run = e.result === 'won' ? run + 1 : 0;
		best = Math.max(best, run);
	}
	const placed = games.filter((e) => e.result !== 'left');
	return {
		game,
		played: games.length,
		won,
		rate: games.length ? won / games.length : null,
		bestStreak: best,
		streak: run,
		meanPlace: placed.length
			? placed.reduce((n, e) => n + e.seats[e.me].place, 0) / placed.length
			: null
	};
}

/** Every achievement this browser holds: the engines' plus the cross-game ones. */
export function earnedFrom(entries: HistoryEntry[], games: readonly GameId[]): string[] {
	const out = new Set(entries.flatMap((e) => e.earned));
	const real = entries.filter(counts);
	if (real.length >= 10) out.add('any.ten');
	if (games.every((g) => real.some((e) => e.game === g))) out.add('any.tour');
	if (real.filter((e) => e.result !== 'left').length >= 20) out.add('any.sport');
	const known = new Set(ACHIEVEMENTS.map((a) => a.id));
	return [...out].filter((id) => known.has(id));
}
