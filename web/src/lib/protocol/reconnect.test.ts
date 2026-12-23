/**
 * What a reload, a dropped link or a sleeping laptop does to a table: before the deal (the lobby
 * comes back, chairs wait) and after it (the host stays the host). Real wasm over MemoryNetwork.
 */
import { afterEach, beforeAll, describe, expect, test } from 'bun:test';
import { quayside } from '#lib/engine/games/quayside.js';
import { MemoryNetwork, NetError } from '#lib/net/link.js';
import type { LobbyRecord, LobbyStore } from './lobbies.js';
import { hostId } from './messages.js';
import { Room, type RoomOptions } from './room.js';
import { MemoryStore } from './store.js';
import { botOptions, done, loadWasm, options, sleep, snap, Watcher } from './testkit.js';

beforeAll(async () => {
	await loadWasm('quayside', quayside);
});

const watcher = new Watcher();
const { until } = watcher;
afterEach(() => {
	for (const r of watcher.rooms) r.destroy();
	watcher.rooms = [];
});

class MemoryLobbies implements LobbyStore {
	kept = new Map<string, LobbyRecord>();
	load = (code: string) => structuredClone(this.kept.get(code) ?? null);
	save = (r: LobbyRecord) => void this.kept.set(r.room.code, structuredClone(r));
	remove = (code: string) => void this.kept.delete(code);
}

/** One browser: what it keeps outlives its page (`destroy`). */
function browser(net: MemoryNetwork, name: string, extra: Partial<RoomOptions> = {}) {
	return options(net, name, {
		store: new MemoryStore(),
		lobbies: new MemoryLobbies(),
		clientId: `client-${name}`,
		seatHoldMs: 3000,
		...extra
	});
}

describe('before the deal', () => {
	test('the host reloads: same table, same setup, everyone in their chair', async () => {
		const net = new MemoryNetwork();
		const ana = browser(net, 'Ana', { password: 'pine-42' });
		const host = await Room.host('LOBR1', 'quayside', ana, {}, 4);
		const bo = await Room.join('LOBR1', browser(net, 'Bo', { password: 'pine-42' }));
		watcher.rooms = [host, bo];
		await until('Bo seated', () => bo.state().seat === 1);
		await host.addBot();
		await until('the bot seated', () => host.state().players.length === 3);
		host.lock(true);
		const id = host.state().room!.id;

		host.destroy();
		await until('Bo waits', () => bo.state().phase === 'reconnecting');
		expect(bo.state().awaiting).toBe('host');
		await sleep(300);
		// (The page asks to host again, with whatever its link said.)
		const back = await Room.host('LOBR1', 'quayside', { ...ana, password: undefined }, {}, 3);
		watcher.rooms = [back, bo];
		await until(
			'all back',
			() => !!back.host?.allHere || back.state().players.every((p) => p.online)
		);
		await until('Bo in the lobby', () => bo.state().phase === 'lobby');
		expect(back.state()).toMatchObject({ isHost: true, seat: 0, private: true, locked: true });
		expect(back.state().room).toMatchObject({ id, seats: 4 });
		expect(back.state().players.map((p) => [p.seat, p.name, p.bot, p.online])).toEqual([
			[0, 'Ana', false, true],
			[1, 'Bo', false, true],
			[2, 'Ada', true, true]
		]);
		expect(bo.state().seat).toBe(1);

		// And it still deals.
		await back.addBot();
		await until('full', () => back.host!.allHere);
		back.start();
		await until('both play', () => [back, bo].every((r) => r.state().phase === 'playing'));
		await until('the kept lobby is gone', () => ana.lobbies!.load('LOBR1') === null);
	}, 30_000);

	test("the host's old page still holds the address for a moment: it waits, not fails", async () => {
		const net = new MemoryNetwork();
		const ana = browser(net, 'Ana');
		const host = await Room.host('LOBR2', 'quayside', ana, {}, 4);
		await until('seated', () => host.state().seat === 0);
		host.destroy();
		const ghost = await net.listen(hostId('LOBR2', 0));
		setTimeout(() => ghost.close(), 400);
		const back = await Room.host('LOBR2', 'quayside', ana, {}, 4);
		watcher.rooms = [back];
		await until('seated', () => back.state().seat === 0);
	}, 20_000);

	test('someone else’s code is still taken', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('LOBR3', 'quayside', browser(net, 'Ana'), {}, 4);
		watcher.rooms = [host];
		await expect(Room.host('LOBR3', 'quayside', browser(net, 'Bo'), {}, 4)).rejects.toMatchObject({
			kind: 'taken'
		} satisfies Partial<NetError>);
	});

	test('a dropped link is not "the host left": the guest gets the same chair back', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('DROP1', 'quayside', browser(net, 'Ana'), {}, 4);
		const bo = await Room.join('DROP1', browser(net, 'Bo'));
		await until('Bo seated', () => bo.state().seat === 1);
		const cy = await Room.join('DROP1', browser(net, 'Cy'));
		watcher.rooms = [host, bo, cy];
		await until('seated', () => bo.state().seat === 1 && cy.state().seat === 2);
		const phases = new Set<string>();
		(bo as unknown as { opts: RoomOptions }).opts.onChange = (st) => phases.add(st.phase);
		bo.client.dropLink();
		await until('Bo noticed', () => phases.has('reconnecting'));
		await until('Bo is back', () => bo.state().phase === 'lobby' && host.host!.players[1]!.online);
		expect(bo.state().seat).toBe(1);
		expect(cy.state().seat).toBe(2);
	}, 20_000);

	test('a guest reloads and keeps the chair, even at a locked, full table; no deal meanwhile', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('GRLD1', 'quayside', browser(net, 'Ana'), {}, 3);
		const him = browser(net, 'Bo');
		const bo = await Room.join('GRLD1', him);
		await until('Bo seated', () => bo.state().seat === 1);
		const cy = await Room.join('GRLD1', browser(net, 'Cy'));
		watcher.rooms = [host, bo, cy];
		await until('full', () => host.host!.allHere);
		host.lock(true);
		bo.destroy();
		await until('Bo shows as away', () => host.host!.players[1]?.online === false);
		host.start();
		expect(host.state().phase).toBe('lobby');
		const back = await Room.join('GRLD1', him);
		watcher.rooms = [host, back, cy];
		await until('back in seat 1', () => back.state().seat === 1 && host.host!.allHere);
	}, 20_000);

	test('leaving on purpose frees the chair at once', async () => {
		const net = new MemoryNetwork();
		const ana = browser(net, 'Ana', { seatHoldMs: 60_000 });
		const host = await Room.host('LEFT1', 'quayside', ana, {}, 4);
		const bo = await Room.join('LEFT1', browser(net, 'Bo'));
		await until('Bo seated', () => bo.state().seat === 1);
		const cy = await Room.join('LEFT1', browser(net, 'Cy'));
		watcher.rooms = [host, bo, cy];
		await until('seated', () => cy.state().seat === 2);
		await bo.leave();
		await until('freed', () => host.host!.players[1] === null);
		// The host leaving closes the table for good.
		await host.leave();
		await until('Cy told', () => cy.state().phase === 'closed');
		expect(cy.state().message).toBe('The host closed the table.');
		expect(ana.lobbies!.load('LEFT1')).toBeNull();
	}, 20_000);

	test('a host that never comes back: the guest is told so, in the end', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('GONE1', 'quayside', browser(net, 'Ana'), {}, 4);
		const bo = await Room.join('GONE1', browser(net, 'Bo', { lobbyWaitMs: 500 }));
		watcher.rooms = [bo];
		await until('seated', () => bo.state().seat === 1);
		host.destroy();
		await until('told', () => bo.state().phase === 'closed');
		expect(bo.state().message).toContain("didn't come back");
	}, 20_000);

	test('a newcomer who knocks while the host reloads gets in', async () => {
		const net = new MemoryNetwork();
		const ana = browser(net, 'Ana');
		const host = await Room.host('KNOCK', 'quayside', ana, {}, 4);
		await until('seated', () => host.state().seat === 0);
		host.destroy();
		const joining = Room.join('KNOCK', browser(net, 'Bo', { joinRetryMs: 5000 }));
		await sleep(300);
		const back = await Room.host('KNOCK', 'quayside', ana, {}, 4);
		const bo = await joining;
		watcher.rooms = [back, bo];
		await until('seated', () => bo.state().seat === 1);
	}, 20_000);
});

describe('after the deal', () => {
	/** `n` browsers at a dealt table, each playing itself. */
	async function dealt(code: string, n: number, extra: Partial<RoomOptions> = {}) {
		const net = new MemoryNetwork();
		const opts = Array.from({ length: n }, (_, i) =>
			botOptions(net, `P${i}`, { store: new MemoryStore(), hostGraceMs: 3000, ...extra })
		);
		const rooms = [await Room.host(code, 'quayside', opts[0], {}, Math.max(3, n))];
		for (const o of opts.slice(1)) {
			const r = await Room.join(code, o);
			rooms.push(r);
			await until('seated', () => r.state().seat === rooms.length - 1);
		}
		await rooms[0].fillBots();
		watcher.rooms = rooms;
		await until('everyone seated', () => rooms[0].host!.allHere);
		rooms[0].start();
		await until('some play', () => rooms.every((r) => (snap(r)?.logLen ?? 0) > 30));
		return { net, opts, rooms };
	}
	const oneLog = (rooms: Room[]) => {
		const n = Math.min(...rooms.map((r) => r.client.replica!.length));
		expect(new Set(rooms.map((r) => r.client.replica!.digestAt(n))).size).toBe(1);
	};

	test('the host reloads and is still the host', async () => {
		const t = await dealt('HRLD1', 3);
		t.rooms[0].destroy();
		await until('the others wait for it', () =>
			t.rooms.slice(1).every((r) => r.state().awaiting === 'host')
		);
		await sleep(400);
		t.rooms[0] = await Room.join('HRLD1', t.opts[0]);
		await until('all back on it', () =>
			t.rooms.every((r) => r.state().phase === 'playing' && r.state().epoch === 1)
		);
		expect(t.rooms.map((r) => r.isHost)).toEqual([true, false, false]);
		await until('the game ends', () => t.rooms.every(done));
		oneLog(t.rooms);
		expect(t.rooms[0].isHost).toBe(true);
	}, 90_000);

	test('reloading again and again keeps hosting', async () => {
		const t = await dealt('HRLD2', 3, { botDelayMs: 20 });
		for (let i = 1; i <= 3; i++) {
			t.rooms[0].destroy();
			await sleep(100);
			t.rooms[0] = await Room.join('HRLD2', t.opts[0]);
			await until(`round ${i}`, () =>
				t.rooms.every((r) => r.state().phase === 'playing' && r.client.connected)
			);
			expect(t.rooms[0].isHost).toBe(true);
			await sleep(150);
		}
		oneLog(t.rooms);
		await until('the game ends', () => t.rooms.every(done));
		oneLog(t.rooms);
	}, 90_000);

	test('a host that left its seat to a bot is not waited for', async () => {
		const t = await dealt('HBOT1', 3, { hostGraceMs: 60_000, botDelayMs: 20 });
		await t.rooms[0].leave('bot');
		await until('someone took over', () => t.rooms.slice(1).some((r) => r.isHost), 15_000);
		await until('the game ends', () => t.rooms.slice(1).every(done));
	}, 90_000);

	test('a move that waited out the grace is not held against the next host', async () => {
		// The grace is longer than a host may sit on a move.
		const t = await dealt('AGING', 3, { hostGraceMs: 2500, censorMs: 1500, botDelayMs: 20 });
		t.rooms[0].destroy();
		const left = t.rooms.slice(1);
		await until('someone took over', () => left.some((r) => r.isHost), 15_000);
		await sleep(2500);
		expect(left.map((r) => r.state().deposed)).toEqual([[], []]);
		expect(left.map((r) => r.state().epoch)).toEqual([1, 1]);
	}, 60_000);

	test('a host cut off from everyone orders nothing, and joins them when they moved on', async () => {
		const t = await dealt('SLEEP', 3, { hostGraceMs: 200, botDelayMs: 30 });
		const host = t.rooms[0];
		// Its network goes: every link drops, and nobody reaches it (nor it them).
		const listen = (host as unknown as { listener: { close(): void } }).listener;
		listen.close();
		(host as unknown as { mesh: { close(): void } }).mesh.close();
		await until('alone', () => host.host!.remoteOnline === 0);
		await sleep(120);
		const at = host.client.replica!.length;
		await until('the others moved on', () => t.rooms.slice(1).some((r) => r.isHost));
		expect(host.client.replica!.length).toBe(at);
		await until('it joined them', () => !host.isHost && host.state().phase === 'playing');
		await until('the game ends', () => t.rooms.every(done));
		oneLog(t.rooms);
	}, 90_000);

	test('two people: the other one leaves for good, and the host plays on', async () => {
		const t = await dealt('DUO01', 2, { botDelayMs: 20 });
		t.rooms[1].destroy();
		await until('alone', () => t.rooms[0].host!.remoteOnline === 0);
		await until('ordering again', () => !t.rooms[0].host!.syncing, 15_000);
		expect(t.rooms[0].isHost).toBe(true);
	}, 60_000);

	test('host and guest reload together', async () => {
		const t = await dealt('BOTH1', 2, { botDelayMs: 20 });
		for (const r of t.rooms) r.destroy();
		await sleep(50);
		t.rooms[1] = await Room.join('BOTH1', t.opts[1]);
		await sleep(200);
		t.rooms[0] = await Room.join('BOTH1', t.opts[0]);
		await until('the game ends', () => t.rooms.every(done));
		expect(t.rooms[0].isHost).toBe(true);
		oneLog(t.rooms);
	}, 90_000);
});
