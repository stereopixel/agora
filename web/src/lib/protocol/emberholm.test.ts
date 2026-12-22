/**
 * Emberholm tables in one process: real engine (wasm, with its own bot), real session code,
 * in-memory network. Needs `just wasm` first.
 */
import { beforeAll, describe, expect, test } from 'bun:test';
import type { Stage } from '#lib/engine/index.js';
import { emberholm } from '#lib/engine/games/emberholm.js';
import type { PublicView } from '#lib/engine/emberholm.js';
import { MemoryNetwork } from '#lib/net/link.js';
import { Room } from './room.js';
import { MemoryStore } from './store.js';
import {
	botOptions,
	describeRoom as describeBase,
	done,
	loadWasm,
	snap,
	Watcher
} from './testkit.js';

beforeAll(() => loadWasm('emberholm', emberholm));

const pub = (r: Room) => snap(r)?.public as PublicView | null;
/** A room, with this game's phase, for a timed-out wait. */
const describeRoom = (r: Room) => {
	const p = pub(r);
	return `${describeBase(r)} phase=${p?.phase} turn=${p?.turn} current=${p?.current} legal=${JSON.stringify(snap(r)?.legal).slice(0, 120)}`;
};
const watcher = new Watcher(90_000, describeRoom);
const until = watcher.until;

async function table(
	code: string,
	seats = 4,
	config: Record<string, unknown> = { ashfleet: false, tidewild: null }
) {
	const net = new MemoryNetwork();
	const stores = Array.from({ length: seats }, () => new MemoryStore());
	const host = await Room.host(
		code,
		'emberholm',
		botOptions(net, 'Ana', { store: stores[0] }),
		config,
		seats
	);
	const rooms = [host];
	for (const [i, name] of ['Bo', 'Cy', 'Di', 'Ed', 'Fay'].slice(0, seats - 1).entries())
		rooms.push(await Room.join(code, botOptions(net, name, { store: stores[i + 1] })));
	watcher.rooms = rooms;
	// each guest learns its seat a moment after the host is full (later on a busy machine)
	await until(
		'everyone seated',
		() => host.host!.full && rooms.every((r) => r.state().seat !== null)
	);
	host.start();
	return { net, code, rooms, stores };
}

const CLEAN: Stage = { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false };
/**
 * Moves that can honestly lose a race: an answer to an offer that ended with the turn, or an
 * offer that reached a seat as its second turn began (R3.3).
 */
const RACES = /no_offer|not_to_you|not_your_turn|wrong_phase|not_yours|second_turn/;
const ASHFLEET = { ashfleet: true, tidewild: null };

function expectAgreement(rooms: Room[]) {
	expect(new Set(rooms.map((r) => snap(r)?.digest)).size).toBe(1);
	for (const r of rooms) expect(snap(r)?.stage).toEqual(CLEAN);
	for (const inc of rooms[0].client.replica!.incidents) {
		expect(inc.receipt.status).toBe('rejected');
		expect(inc.receipt.reason ?? '').toMatch(RACES);
	}
}

describe('Emberholm over the session layer', () => {
	test('four seats play to ten points with the engine bot and agree', async () => {
		const t = await table('EMBER');
		expect(t.rooms[0].state().room?.seats).toBe(4);
		await until('the game ends', () => t.rooms.every(done), 240_000);
		expectAgreement(t.rooms);
		const p = pub(t.rooms[1])!;
		expect(p.winner).not.toBeNull();
		expect(p.outcome?.length).toBe(4);
		expect(p.finalPoints?.[p.winner!]).toBeGreaterThanOrEqual(10);
		for (const r of t.rooms) r.destroy();
	}, 300_000);

	test('six seats play the large island with paired turns and agree', async () => {
		const t = await table('EMBR6', 6);
		let seconds = 0;
		let lastTurn = -1;
		await until(
			'the game ends',
			() => {
				const p = pub(t.rooms[0]);
				if (p && p.lead !== null && p.turn !== lastTurn) {
					// R3.3: the second turn goes to the player three seats on.
					expect(p.current).toBe((p.lead + 3) % 6);
					seconds++;
					lastTurn = p.turn;
				}
				return t.rooms.every(done);
			},
			280_000
		);
		expectAgreement(t.rooms);
		const p = pub(t.rooms[2])!;
		expect(p.island).toBe('large');
		expect(p.terrain.length).toBe(30);
		expect(p.outcome?.length).toBe(6);
		expect(p.finalPoints?.[p.winner!]).toBeGreaterThanOrEqual(10);
		expect(seconds).toBeGreaterThan(3);
		for (const r of t.rooms) r.destroy();
	}, 300_000);

	test('four seats play the Ashfleet expansion to 13 and agree', async () => {
		const t = await table('ASHFL', 4, ASHFLEET);
		// Every seat agreed to the mode before sitting down.
		for (const r of t.rooms) expect(r.state().room?.config).toEqual(ASHFLEET);
		let landed = false;
		await until(
			'the game ends',
			() => {
				const a = pub(t.rooms[0])?.ashfleet;
				if (a && a.attacks > 0) landed = true;
				return t.rooms.every(done);
			},
			280_000
		);
		expectAgreement(t.rooms);
		const p = pub(t.rooms[1])!;
		expect(p.expansions).toEqual(['ashfleet']);
		expect(p.ashfleet).not.toBeNull();
		expect(p.devDeck).toBe(0);
		expect(p.finalPoints?.[p.winner!]).toBeGreaterThanOrEqual(13);
		expect(landed).toBe(true);
		for (const r of t.rooms) r.destroy();
	}, 300_000);

	test('a guest reloads mid-game and resumes its seat', async () => {
		const t = await table('EMRLD');
		await until('a few turns in', () => (pub(t.rooms[0])?.turn ?? 0) >= 6, 120_000);
		const old = t.rooms[2];
		old.destroy();
		const at = old.client.replica?.length;
		const back = await Room.join(t.code, botOptions(t.net, 'Cy', { store: t.stores[2] }));
		t.rooms[2] = back;
		watcher.rooms = t.rooms;
		expect(back.state().seat).toBe(2);
		await until('the game ends', () => t.rooms.every(done), 240_000);
		// The page that left must stay silent: a second signer for one seat forks its chain.
		expect(old.client.replica?.length).toBe(at);
		expectAgreement(t.rooms);
		for (const r of t.rooms) r.destroy();
	}, 300_000);
});
