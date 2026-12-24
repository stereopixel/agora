/**
 * Whole tables in one process: real engine (wasm), real session code, in-memory network.
 * Needs `just wasm` first.
 */
import { beforeAll, describe, expect, test } from 'bun:test';
import { gameBuild, loadGame, type BuildInfo, type Stage } from '#lib/engine/index.js';
import { quayside } from '#lib/engine/games/quayside.js';
import { MemoryNetwork } from '#lib/net/link.js';
import type { Adversary } from './host.js';
import { hostId, PEER_PREFIX, PROTOCOL_VERSION } from './messages.js';
import { Room, type RoomState } from './room.js';
import { botKey, MemoryStore } from './store.js';
import { botOptions, done, loadWasm, sleep, snap, Watcher } from './testkit.js';

/** The seat that signed a message: the byte after the envelope's length and room id. */
function authorOf(msg: Uint8Array): number {
	let i = 0;
	while (i < msg.length && msg[i] & 0x80) i++;
	return msg[i + 1 + 16] ?? -1;
}

let build: BuildInfo;

beforeAll(async () => {
	build = await loadWasm('quayside', quayside);
});

const watcher = new Watcher();
const until = watcher.until;

interface Table {
	net: MemoryNetwork;
	code: string;
	rooms: Room[];
	stores: MemoryStore[];
}

/** A host and three guests, seated and dealt. */
async function table(code: string, _unused = 0, adversary?: Adversary): Promise<Table> {
	const net = new MemoryNetwork();
	const stores = [0, 1, 2, 3].map(() => new MemoryStore());
	const host = await Room.host(
		code,
		'quayside',
		{
			...botOptions(net, 'Ana', { store: stores[0] }),
			adversary
		},
		{},
		4
	);
	const rooms = [host];
	for (const [i, name] of ['Bo', 'Cy', 'Di'].entries()) {
		rooms.push(await Room.join(code, botOptions(net, name, { store: stores[i + 1] })));
	}
	watcher.rooms = rooms;
	// full at the host first; each guest learns its seat a moment later (slower when the machine is
	// busy, as under `bun test --parallel`)
	await until(
		'everyone seated',
		() => host.host!.full && rooms.every((r) => r.state().seat !== null)
	);
	host.start();
	return { net, code, rooms, stores };
}

/** Every room holds the same log, as far as the shortest one goes. */
function expectSameLog(rooms: Room[]) {
	const n = Math.min(...rooms.map((r) => r.client.replica!.length));
	const digests = rooms.map((r) => r.client.replica!.digestAt(n));
	expect(new Set(digests).size).toBe(1);
	for (const r of rooms) expect(snap(r)?.stage.kind).not.toBe('halted');
}

const CLEAN: Stage = { kind: 'done', reason: null, cheaters: [], abandoned: [], noContest: false };

function expectAgreement(rooms: Room[]) {
	const digests = rooms.map((r) => snap(r)?.digest);
	expect(new Set(digests).size).toBe(1);
	// Concurrent actions (e.g. two trading offers/accepts in flight) may be rejected, never cheating.
	const replica = rooms[0].client.replica!;
	for (const inc of replica.incidents) {
		expect(inc.receipt.status).toBe('rejected');
	}
	for (const r of rooms) expect(snap(r)?.stage).toEqual(CLEAN);
}

describe('tables over the session layer', () => {
	test('four seats play Quayside to the end and agree', async () => {
		const t = await table('PLAYA');
		const seats = t.rooms.map((r) => r.state().seat);
		expect(seats).toEqual([0, 1, 2, 3]);
		await until('the game ends', () => t.rooms.every(done));
		expectAgreement(t.rooms);
		const s = snap(t.rooms[2])!;
		expect(s.fingerprints.every((f) => typeof f === 'string')).toBe(true);
		// Every seat judges the same achievements, and whoever placed first won.
		expect(s.achievements).toHaveLength(4);
		for (const r of t.rooms) expect(snap(r)!.achievements).toEqual(s.achievements);
		const out = (s.public as { outcome: { seat: number; rank: number }[] }).outcome;
		for (const p of out)
			expect(s.achievements[p.seat]!.includes('quayside.win')).toBe(p.rank === 1);
		for (const r of t.rooms) r.destroy();
	}, 120_000);

	test('the host reloads mid-hand: its bots come back with it', async () => {
		const net = new MemoryNetwork();
		const store = new MemoryStore();
		const host = await Room.host('BOTRL', 'quayside', botOptions(net, 'Ana', { store }), {}, 4);
		const guest = await Room.join('BOTRL', botOptions(net, 'Bo'));
		await host.addBot();
		await host.addBot();
		watcher.rooms = [host, guest];
		// full at the host first; each guest learns its seat a moment later (slower when the machine is
		// busy, as under `bun test --parallel`)
		await until('everyone seated', () => host.host!.full);
		host.start();
		await until('some tricks', () => (snap(guest)?.logLen ?? 0) > 40);
		host.destroy();
		// Saved beside the host's seat, and not offered as seats of their own.
		expect((await store.list()).map((r) => r.code)).toEqual(['BOTRL']);
		const back = await Room.join('BOTRL', botOptions(net, 'Ana', { store }));
		watcher.rooms = [back, guest];
		await until('the game ends', () => [back, guest].every(done));
		expectAgreement([back, guest]);
		await back.leave('end');
		expect(await store.load(botKey('BOTRL', 2))).toBeNull();
		guest.destroy();
	}, 120_000);

	test('a table of you and bots (practice) resumes after a reload', async () => {
		const net = new MemoryNetwork();
		const store = new MemoryStore();
		const opts = botOptions(net, 'Ana', { store, practice: true });
		const host = await Room.host('SOLOR', 'quayside', opts, {}, 4);
		for (let i = 0; i < 3; i++) await host.addBot();
		watcher.rooms = [host];
		// full at the host first; each guest learns its seat a moment later (slower when the machine is
		// busy, as under `bun test --parallel`)
		await until('everyone seated', () => host.host!.full);
		host.start();
		await until('some tricks', () => (snap(host)?.logLen ?? 0) > 40);
		host.destroy();
		expect((await store.list())[0]?.practice).toBe(true);
		const back = await Room.join('SOLOR', opts);
		watcher.rooms = [back];
		await until('the game ends', () => done(back));
		expect(snap(back)?.stage).toEqual(CLEAN);
		back.destroy();
	}, 120_000);

	test('the host vanishes mid-hand: a guest takes over and the old host comes back', async () => {
		const t = await table('MIGRA');
		await until('some tricks', () => (snap(t.rooms[1])?.logLen ?? 0) > 40);
		t.rooms[0].destroy();
		await until('a new host', () => t.rooms.slice(1).some((r) => r.isHost));
		const newHost = t.rooms.find((r, i) => i > 0 && r.isHost)!;
		// its own seat is told a moment after it takes over
		await until('its seat knows the new epoch', () =>
			t.net.ids().includes(hostId(t.code, newHost.state().epoch))
		);
		// The old host's browser reloads and resumes its seat from storage.
		const back = await Room.join(t.code, botOptions(t.net, 'Ana', { store: t.stores[0] }));
		t.rooms[0] = back;
		await until('the game ends', () => t.rooms.every(done));
		expectAgreement(t.rooms);
		expect(back.state().isHost).toBe(false);
		for (const r of t.rooms) r.destroy();
	}, 120_000);

	test('a guest reloads mid-game and resumes its seat', async () => {
		const t = await table('RELOD');
		await until('some play', () => (snap(t.rooms[0])?.logLen ?? 0) > 30);
		const hand = snap(t.rooms[2])?.private;
		t.rooms[2].destroy();
		const back = await Room.join(t.code, botOptions(t.net, 'Cy', { store: t.stores[2] }));
		t.rooms[2] = back;
		expect(back.state().seat).toBe(2);
		expect(snap(back)?.private).toBeDefined();
		void hand;
		await until('the game ends', () => t.rooms.every(done));
		expectAgreement(t.rooms);
		for (const r of t.rooms) r.destroy();
	}, 120_000);

	test('a full table and a wrong version are refused', async () => {
		const t = await table('FULLY', 100);
		const extra = await Room.join(t.code, botOptions(t.net, 'Ed'));
		await until('refused', () => extra.state().phase === 'failed');
		expect(extra.state().message).toContain('already started');

		const net = new MemoryNetwork();
		// A host on another engine build: the joiner loads the game, compares and bows out.
		const host = await Room.host('VERSN', 'quayside', {
			...botOptions(net, 'A'),
			engine: '0.0.0+quayside@0.0.0'
		});
		const old = await Room.join('VERSN', botOptions(net, 'B'));
		await until('refused', () => old.state().phase === 'failed');
		expect(old.state().message).toContain('Reload the page');
		for (const r of [...t.rooms, extra, host, old]) r.destroy();
	}, 60_000);

	test('a stranger cannot take a seat that belongs to someone else', async () => {
		const t = await table('SEATS', 100);
		await until('dealt', () => (snap(t.rooms[0])?.logLen ?? 0) > 8);
		// A different browser claims seat 3 by copying its saved record, minus the client id.
		const saved = await t.stores[3].load(t.code);
		const thief = new MemoryStore();
		await thief.save({ ...saved!.record, clientId: 'not-the-real-one' });
		const room = await Room.join(t.code, botOptions(t.net, 'Mallory', { store: thief }));
		await until('refused', () => room.state().phase === 'failed');
		expect(room.state().message).toContain('belongs to someone else');
		for (const r of [...t.rooms, room]) r.destroy();
	}, 60_000);

	test('leaving ends the table for everyone', async () => {
		const t = await table('LEAVE', 100);
		await until('dealt', () => (snap(t.rooms[0])?.logLen ?? 0) > 8);
		await t.rooms[3].leave('end', 'had to go');
		await until('ended', () => t.rooms.slice(0, 3).every(done));
		expect(snap(t.rooms[0])?.stage).toEqual({
			kind: 'done',
			reason: 'seat 3: had to go',
			cheaters: [],
			abandoned: [3],
			noContest: false
		});
		for (const r of t.rooms) r.destroy();
	}, 60_000);

	test('ending a practice table leaves nothing to rejoin', async () => {
		const store = new MemoryStore();
		const opts = botOptions(new MemoryNetwork(), 'Ana', { store, practice: true });
		const host = await Room.host('ENDPR', 'quayside', opts, {}, 4);
		for (let i = 0; i < 3; i++) await host.addBot();
		watcher.rooms = [host];
		// full at the host first; each guest learns its seat a moment later (slower when the machine is
		// busy, as under `bun test --parallel`)
		await until('everyone seated', () => host.host!.full);
		host.start();
		await until('dealt', () => (snap(host)?.logLen ?? 0) > 8);
		await host.leave('end');
		await sleep(50);
		expect(await store.list()).toEqual([]);
		expect(await store.load(botKey('ENDPR', 1))).toBeNull();
	}, 60_000);

	test('a finished table stays finished after a reload', async () => {
		const store = new MemoryStore();
		const opts = botOptions(new MemoryNetwork(), 'Ana', { store, practice: true });
		const host = await Room.host('DONER', 'quayside', opts, {}, 4);
		for (let i = 0; i < 3; i++) await host.addBot();
		watcher.rooms = [host];
		// full at the host first; each guest learns its seat a moment later (slower when the machine is
		// busy, as under `bun test --parallel`)
		await until('everyone seated', () => host.host!.full);
		host.start();
		await until('the game ends', () => done(host));
		await sleep(50);
		host.destroy();
		const before = (await store.load('DONER'))!.record;
		expect(before.over).toBe(true);
		await sleep(5);
		const back = await Room.join('DONER', opts);
		watcher.rooms = [back];
		await until('hosting again', () => back.state().phase === 'playing');
		await sleep(100);
		const after = (await store.load('DONER'))!.record;
		expect(after.updated).toBeGreaterThan(before.updated);
		expect(after.over).toBe(true);
		back.destroy();
	}, 120_000);

	test('a host ending the table leaves nobody a seat to rejoin', async () => {
		const t = await table('HSEND', 100);
		await until('dealt', () => (snap(t.rooms[1])?.logLen ?? 0) > 8);
		await t.rooms[0].leave('end');
		await until('closed', () => t.rooms.slice(1).every((r) => r.state().phase === 'closed'));
		await sleep(50);
		for (const s of t.stores) expect(await s.list()).toEqual([]);
		for (const r of t.rooms) r.destroy();
	}, 60_000);

	test('a guest who leaves the lobby frees the seat', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('LOBBY', 'quayside', botOptions(net, 'Ana'));
		const bo = await Room.join('LOBBY', botOptions(net, 'Bo'));
		const cy = await Room.join('LOBBY', botOptions(net, 'Cy'));
		await until('seated', () => host.state().players.length === 3);
		await until('cy sees bo', () => cy.state().players.length === 3);
		bo.destroy();
		await until('seat freed', () => host.state().players.length === 2);
		await until('cy told', () => cy.state().players.length === 2);
		expect(cy.state().players.map((p) => p.name)).toEqual(['Ana', 'Cy']);
		// The freed seat takes a newcomer.
		const di = await Room.join('LOBBY', botOptions(net, 'Di'));
		await until('di seated', () => di.state().seat === 1);
		for (const r of [host, cy, di]) r.destroy();
	}, 30_000);

	test('a player who vanishes mid-game shows as away, and the rest can vote to end the game', async () => {
		const t = await table('GHOST', 100);
		await until('joined', () => (snap(t.rooms[0])?.logLen ?? 0) >= 4);
		t.rooms[3].destroy();
		const away = (r: Room) => r.state().players.find((p) => p.seat === 3)?.online === false;
		await until('everyone sees seat 3 away', () => t.rooms.slice(0, 3).every(away));
		// The deal waits on every seat's shares, seat 3's included.
		await until('waiting on seat 3', () => snap(t.rooms[1])?.waitingOn.includes(3) ?? false);
		// One vote isn't enough: everyone else must agree.
		await t.rooms[1].voteStall([3]);
		await until('the vote is seen', () => snap(t.rooms[0])?.stall?.voted.length === 1);
		expect(snap(t.rooms[0])?.stall).toEqual({ seats: [3], voted: [1], needed: [0, 1, 2] });
		expect(snap(t.rooms[0])?.stage.kind).toBe('playing');
		await t.rooms[0].voteStall([3]);
		await t.rooms[2].voteStall([3]);
		await until('ended', () => t.rooms.slice(0, 3).every(done));
		expect(snap(t.rooms[2])?.stage).toEqual({
			kind: 'done',
			reason: 'the others voted to end the game: seat 3 held it up',
			cheaters: [],
			abandoned: [3],
			noContest: false
		});
		// Nothing left to resume: the home page stops offering it.
		await sleep(50);
		expect((await t.stores[2].load(t.code))?.record.over).toBe(true);
		expect((await t.stores[2].list()).map((r) => r.code)).toEqual([t.code]);
		for (const r of t.rooms) r.destroy();
	}, 60_000);

	test('a player can leave a bot in their seat and the game goes on', async () => {
		const t = await table('HANDO', 20);
		// Seat 2 leaves mid-hand; every replica plays its seat from then on.
		await until('some play', () => (snap(t.rooms[0])?.logLen ?? 0) > 40);
		await t.rooms[2].leave('bot');
		await until('a bot runs seat 2', () => !!snap(t.rooms[0])?.handedOver.includes(2));
		const rest = [t.rooms[0], t.rooms[1], t.rooms[3]];
		await until('the game ends', () => rest.every(done));
		expect(snap(t.rooms[1])?.stage).toEqual(CLEAN);
		expect(snap(t.rooms[1])?.handedOver).toEqual([2]);
		const digests = rest.map((r) => snap(r)?.digest);
		expect(new Set(digests).size).toBe(1);
		for (const r of rest) r.destroy();
	}, 120_000);

	test("a host that sits on one seat's moves is deposed, and the game goes on", async () => {
		let censoring = false;
		const t = await table('CENSR', 100, { drop: (m) => censoring && authorOf(m) === 2 });
		await until('the mesh is up', () => t.rooms.every((r) => r.state().mesh.length === 3));
		await until('some play', () => (snap(t.rooms[1])?.logLen ?? 0) > 30);
		censoring = true;
		const rest = t.rooms.slice(1);
		await until('the censor is deposed', () => rest.every((r) => r.state().deposed.includes(0)));
		await until('a new host', () => rest.some((r) => r.isHost));
		const at = snap(t.rooms[1])!.logLen;
		await until('play goes on', () => t.rooms.every((r) => (snap(r)?.logLen ?? 0) > at + 40));
		expectSameLog(t.rooms);
		// The old host kept its seat and plays on as a guest.
		expect(t.rooms[0].isHost).toBe(false);
		expect(t.rooms.filter((r) => r.isHost)).toHaveLength(1);
		for (const r of t.rooms) r.destroy();
	}, 120_000);

	test('a censoring host cannot end the game by blaming the seat it censors', async () => {
		let censoring = false;
		const t = await table('FRAME', 100, { drop: (m) => censoring && authorOf(m) === 2 });
		await until('the mesh is up', () => t.rooms.every((r) => r.state().mesh.length === 3));
		await until('some play', () => (snap(t.rooms[1])?.logLen ?? 0) > 30);
		censoring = true;
		await until('waiting on seat 2', () => snap(t.rooms[0])?.waitingOn.includes(2) ?? false);
		await t.rooms[0].voteStall([2]).catch(() => {});
		await until('the censor is deposed', () =>
			t.rooms.slice(1).every((r) => r.state().deposed.includes(0))
		);
		await until('seat 2 moved on', () => !(snap(t.rooms[1])?.waitingOn.includes(2) ?? true));
		for (const r of t.rooms) expect(snap(r)?.stage.kind).toBe('playing');
		for (const r of t.rooms) r.destroy();
	}, 120_000);

	test('a seat the host stops sending the log to catches up from its peers', async () => {
		let muting = false;
		const t = await table('STARV', 20, { mute: (s) => muting && s === 3 });
		await until('the mesh is up', () => t.rooms.every((r) => r.state().mesh.length === 3));
		await until('some play', () => (snap(t.rooms[1])?.logLen ?? 0) > 30);
		muting = true;
		await until('the game ends', () => t.rooms.every(done));
		expectAgreement(t.rooms);
		// Nobody was censored, so nobody was deposed.
		for (const r of t.rooms) expect(r.state().deposed).toEqual([]);
		for (const r of t.rooms) r.destroy();
	}, 120_000);

	test('two hosts at once: everyone ends up on the newer one with one log', async () => {
		const t = await table('SPLIT', 20);
		await until('the mesh is up', () => t.rooms.every((r) => r.state().mesh.length === 3));
		await until('some play', () => (snap(t.rooms[1])?.logLen ?? 0) > 30);
		t.rooms[0].destroy();
		await until('a new host', () => t.rooms.slice(1).some((r) => r.isHost));
		// Seat 3 didn't notice and claims an epoch of its own further on.
		const rogue = t.rooms[3] as unknown as {
			client: { detach(): void };
			listener: unknown;
			promote(epoch: number): void;
		};
		rogue.client.detach();
		rogue.listener = await t.net.listen(hostId(t.code, 5));
		rogue.promote(5);
		const back = await Room.join(t.code, botOptions(t.net, 'Ana', { store: t.stores[0] }));
		t.rooms[0] = back;
		await until('everyone on epoch 5', () => t.rooms.every((r) => r.state().epoch === 5), 30_000);
		await until('one host', () => t.rooms.filter((r) => r.isHost).length === 1);
		expect(t.rooms.find((r) => r.isHost)?.state().seat).toBe(3);
		await until('the game ends', () => t.rooms.every(done));
		expectAgreement(t.rooms);
		for (const r of t.rooms) r.destroy();
	}, 120_000);

	test('versions: the protocol constant matches the engine; games load on demand', async () => {
		expect(PROTOCOL_VERSION).toBe(build.protocol);
		expect(PEER_PREFIX).toBe(`agora-v${build.protocol}-`);
		expect(gameBuild('quayside')?.engine).toMatch(/\+quayside@/);
		await expect(loadGame('no-such-game')).rejects.toThrow();
	});
});

void ({} as RoomState);

describe('a seeded practice table', () => {
	/** The host's own deeds once four bots' Quayside is dealt. */
	async function deal(code: string, seed: string | undefined) {
		const net = new MemoryNetwork();
		const room = await Room.host(
			code,
			'quayside',
			{
				...botOptions(net, 'Ana', {}),
				autoplay: undefined,
				practice: true,
				seed
			},
			{},
			4
		);
		for (let i = 1; i < 4; i++) await room.addBot();
		await until('four seats', () => room.state().players.length === 4);
		room.start();
		await until(
			'the deal',
			() => (snap(room)?.private as { deeds?: unknown[] })?.deeds?.length === 6
		);
		const hand = JSON.stringify((snap(room)!.private as { deeds: unknown }).deeds);
		const id = room.state().room!.id;
		room.destroy();
		return { id, hand };
	}

	test('deals the same cards again; another seed does not', async () => {
		const first = await deal('SEEDA', '7');
		expect(await deal('SEEDB', '7')).toEqual(first);
		expect((await deal('SEEDC', '8')).hand).not.toBe(first.hand);
	}, 30_000);
});
