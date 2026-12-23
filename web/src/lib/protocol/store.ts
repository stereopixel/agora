/**
 * What a seat keeps so a reload can resume it: the room setup, its secret seed, the log, the last
 * proposal it stored for the host (`host.ts`) and the messages it sent that aren't logged yet. Browsers use IndexedDB; tests use memory.
 */
import type { TableSetup } from '#lib/engine/index.js';
import type { PlayerInfo, Proposal } from './messages.js';

export interface SeatRecord {
	code: string;
	game: string;
	setup: TableSetup;
	seat: number;
	/** The seat's 32-byte secret seed, base64. Whoever reads it can play this seat. */
	secret: string;
	clientId: string;
	/** Host epoch last seen, and which seat hosted it. */
	epoch: number;
	hostSeat: number;
	/** Names and reconnect tokens, so this seat could host the table later. */
	players: PlayerInfo[];
	updated: number;
	/** The game ended: nothing left to resume. */
	over: boolean;
	/** A practice table (you and bots, this browser alone): it resumes as one. */
	practice?: boolean;
}

export interface SavedSeat {
	record: SeatRecord;
	log: Uint8Array[];
	outbox: Uint8Array[];
	pending: Proposal | null;
}

export interface SeatStore {
	load(code: string): Promise<SavedSeat | null>;
	save(record: SeatRecord): Promise<void>;
	append(code: string, index: number, entry: Uint8Array): Promise<void>;
	setOutbox(code: string, outbox: Uint8Array[]): Promise<void>;
	/** The last proposal stored; it must be safe on disk before the seat says it has it. */
	setPending(code: string, pending: Proposal): Promise<void>;
	remove(code: string): Promise<void>;
	/** Every saved seat's record, newest first. */
	list(): Promise<SeatRecord[]>;
}

/** Where a bot run by this browser keeps its seat: beside the table's own (`botStore`). */
export const botKey = (code: string, seat: number) => `${code}${BOT}${seat}`;
const BOT = '~bot';
const isBotKey = (key: string) => key.includes(BOT);

/**
 * A bot's seat, kept beside this browser's own at `code`: its record and outbox under
 * `botKey`, so a reload brings it back. It shares the table's log (`append` is the own seat's
 * job, and a resumed bot catches up from the host like any seat).
 */
export function botStore(base: SeatStore, seat: () => number | null): SeatStore {
	const key = (code: string) => {
		const s = seat();
		return s === null ? null : botKey(code, s);
	};
	return {
		async load(code) {
			const k = key(code);
			const [mine, table] = k ? await Promise.all([base.load(k), base.load(code)]) : [null, null];
			return mine
				? { record: mine.record, log: table?.log ?? [], outbox: mine.outbox, pending: null }
				: null;
		},
		async save(record) {
			const k = key(record.code);
			if (k) await base.save({ ...record, code: k });
		},
		async append() {},
		async setPending() {},
		async setOutbox(code, outbox) {
			const k = key(code);
			if (k) await base.setOutbox(k, outbox);
		},
		async remove(code) {
			const k = key(code);
			if (k) await base.remove(k);
		},
		list: () => base.list()
	};
}

export class MemoryStore implements SeatStore {
	private seats = new Map<string, SavedSeat>();

	async load(code: string): Promise<SavedSeat | null> {
		const s = this.seats.get(code);
		return s
			? { ...s, record: structuredClone(s.record), log: [...s.log], outbox: [...s.outbox] }
			: null;
	}

	async save(record: SeatRecord) {
		const s = this.seats.get(record.code);
		this.seats.set(record.code, {
			record: structuredClone(record),
			log: s?.log ?? [],
			outbox: s?.outbox ?? [],
			pending: s?.pending ?? null
		});
	}

	async append(code: string, index: number, entry: Uint8Array) {
		const s = this.seats.get(code);
		if (s && index === s.log.length) s.log.push(entry);
	}

	async setOutbox(code: string, outbox: Uint8Array[]) {
		const s = this.seats.get(code);
		if (s) s.outbox = [...outbox];
	}

	async setPending(code: string, pending: Proposal) {
		const s = this.seats.get(code);
		if (s) s.pending = pending;
	}

	async remove(code: string) {
		this.seats.delete(code);
		if (!isBotKey(code)) {
			for (const k of [...this.seats.keys()]) if (k.startsWith(code + BOT)) this.seats.delete(k);
		}
	}

	async list(): Promise<SeatRecord[]> {
		return [...this.seats.values()]
			.filter((s) => !isBotKey(s.record.code))
			.map((s) => structuredClone(s.record))
			.sort((a, b) => b.updated - a.updated);
	}
}

const DB = 'agora';
const VERSION = 1;
/** Where a seat's stored proposal is kept, beside its outbox. */
const NEXT = '~next';

function req<T>(r: IDBRequest<T>): Promise<T> {
	return new Promise((resolve, reject) => {
		r.onsuccess = () => resolve(r.result);
		r.onerror = () => reject(r.error);
	});
}

function done(tx: IDBTransaction): Promise<void> {
	return new Promise((resolve, reject) => {
		tx.oncomplete = () => resolve();
		tx.onerror = () => reject(tx.error);
		tx.onabort = () => reject(tx.error);
	});
}

/** Records expire: a table nobody touched for a week is gone. */
const MAX_AGE_MS = 7 * 24 * 3600 * 1000;

export class IdbStore implements SeatStore {
	private db: Promise<IDBDatabase>;

	constructor() {
		const open = indexedDB.open(DB, VERSION);
		open.onupgradeneeded = () => {
			const db = open.result;
			db.createObjectStore('seats', { keyPath: 'code' });
			db.createObjectStore('log');
			db.createObjectStore('outbox');
		};
		this.db = req(open);
		void this.prune();
	}

	private async prune() {
		const db = await this.db;
		const all = (await req(db.transaction('seats').objectStore('seats').getAll())) as SeatRecord[];
		// A bot's seat goes with its table's (`remove`).
		for (const r of all) {
			if (!isBotKey(r.code) && Date.now() - r.updated > MAX_AGE_MS) await this.remove(r.code);
		}
	}

	async load(code: string): Promise<SavedSeat | null> {
		const db = await this.db;
		const tx = db.transaction(['seats', 'log', 'outbox']);
		const record = (await req(tx.objectStore('seats').get(code))) as SeatRecord | undefined;
		if (!record) return null;
		const range = IDBKeyRange.bound([code, 0], [code, Number.MAX_SAFE_INTEGER]);
		const log = (await req(tx.objectStore('log').getAll(range))) as Uint8Array[];
		const outbox = ((await req(tx.objectStore('outbox').get(code))) ?? []) as Uint8Array[];
		const pending = (await req(tx.objectStore('outbox').get(code + NEXT))) as Proposal | undefined;
		return { record, log, outbox, pending: pending ?? null };
	}

	async save(record: SeatRecord) {
		const db = await this.db;
		const tx = db.transaction('seats', 'readwrite');
		tx.objectStore('seats').put(record);
		await done(tx);
	}

	async append(code: string, index: number, entry: Uint8Array) {
		const db = await this.db;
		const tx = db.transaction('log', 'readwrite');
		tx.objectStore('log').put(entry, [code, index]);
		await done(tx);
	}

	async setOutbox(code: string, outbox: Uint8Array[]) {
		const db = await this.db;
		const tx = db.transaction('outbox', 'readwrite');
		tx.objectStore('outbox').put(outbox, code);
		await done(tx);
	}

	async setPending(code: string, pending: Proposal) {
		const db = await this.db;
		const tx = db.transaction('outbox', 'readwrite');
		tx.objectStore('outbox').put(pending, code + NEXT);
		await done(tx);
	}

	async list(): Promise<SeatRecord[]> {
		const db = await this.db;
		const all = (await req(db.transaction('seats').objectStore('seats').getAll())) as SeatRecord[];
		return all.filter((r) => !isBotKey(r.code)).sort((a, b) => b.updated - a.updated);
	}

	async remove(code: string) {
		const db = await this.db;
		const tx = db.transaction(['seats', 'log', 'outbox'], 'readwrite');
		tx.objectStore('seats').delete(code);
		tx.objectStore('log').delete(IDBKeyRange.bound([code, 0], [code, Number.MAX_SAFE_INTEGER]));
		tx.objectStore('outbox').delete(code);
		tx.objectStore('outbox').delete(code + NEXT);
		if (!isBotKey(code)) {
			// This browser's bots at the table go with it.
			const bots = IDBKeyRange.bound(code + BOT, code + BOT + '\uffff');
			tx.objectStore('seats').delete(bots);
			tx.objectStore('outbox').delete(bots);
		}
		await done(tx);
	}
}
