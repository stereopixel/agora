/**
 * Live lobby features: read-only peeking before taking a seat, reconfiguring game/seats/options
 * while players are in the lobby, toggling privacy live, and renaming players. Uses real WASM
 * engines over MemoryNetwork.
 */
import { beforeAll, describe, expect, test } from 'bun:test';
import { emberholm } from '#lib/engine/games/emberholm.js';
import { marchwall } from '#lib/engine/games/marchwall.js';
import { MemoryNetwork, NetError } from '#lib/net/link.js';
import { Room, type RoomPreview } from './room.js';
import { loadWasm, options, sleep } from './testkit.js';

beforeAll(async () => {
	await loadWasm('emberholm', emberholm);
	await loadWasm('marchwall', marchwall);
});

async function until(what: string, ok: () => boolean, ms = 10_000) {
	const t0 = Date.now();
	while (!ok()) {
		if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}`);
		await sleep(10);
	}
}

describe('lobby peek', () => {
	test('peeking returns live table details without taking a seat and receives live updates', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('PEEK1', 'emberholm', options(net, 'Ana'), { ashfleet: false }, 4);
		const updates: RoomPreview[] = [];
		const peek = await Room.peek('PEEK1', net, {
			onUpdate: (p) => updates.push(p)
		});

		expect(peek.preview).toMatchObject({
			code: 'PEEK1',
			game: 'emberholm',
			seats: 4,
			config: { ashfleet: false },
			players: 1,
			hostName: 'Ana',
			started: false,
			locked: false,
			private: false,
			full: false
		});
		// Peeking does not claim a seat.
		expect(host.state().players).toHaveLength(1);

		// Host updates options, privacy, and name: peeker sees all of them live.
		await host.configure({ config: { ashfleet: true } });
		host.setPassword('pine-42');
		host.rename('Anastasia');

		await until('peeker sees live updates', () =>
			updates.some(
				(u) =>
					(u.config as { ashfleet?: boolean }).ashfleet === true &&
					u.private &&
					u.hostName === 'Anastasia'
			)
		);

		// Host switches game live: peeker sees the new game and seat count.
		await host.configure({ game: 'marchwall', seats: 3, config: { farmers: false } });
		await until('peeker sees switched game', () => updates.at(-1)?.game === 'marchwall');
		expect(updates.at(-1)).toMatchObject({
			game: 'marchwall',
			seats: 3,
			config: { farmers: false }
		});

		peek.close();
		host.destroy();
	});

	test('peeking an unknown code rejects with unavailable', async () => {
		const net = new MemoryNetwork();
		await expect(Room.peek('NOPE1', net, { timeoutMs: 500 })).rejects.toBeInstanceOf(NetError);
	});
});

describe('live lobby configuration', () => {
	test('host can change options, switch games, shrink seats with bots, and start cleanly', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('CONF1', 'emberholm', options(net, 'Ana'), { ashfleet: false }, 4);
		const bo = await Room.join('CONF1', options(net, 'Bo'));
		await until('Bo seated', () => bo.state().seat === 1);

		// Add two bots to fill 4 seats.
		await host.fillBots();
		await until('4 players seated', () => host.state().players.length === 4);

		// Switch to 3-seat Marchwall: excess bot is dropped automatically, Bo sees Marchwall.
		const ok = await host.configure({
			game: 'marchwall',
			seats: 3,
			config: { farmers: false }
		});
		expect(ok).toBe(true);
		await until('Bo sees Marchwall', () => bo.state().room?.game === 'marchwall');
		expect(bo.state().room).toMatchObject({
			game: 'marchwall',
			seats: 3,
			config: { farmers: false }
		});
		expect(host.state().players).toHaveLength(3);

		// Guest renames themselves before start.
		bo.rename('Bowie');
		await until('host sees Bowie', () => host.state().players.some((p) => p.name === 'Bowie'));

		// Start the reconfigured game: both host and guest transition cleanly into playing.
		host.start();
		await until(
			'both playing Marchwall',
			() => host.state().phase === 'playing' && bo.state().phase === 'playing'
		);
		expect(host.state().snapshot).not.toBeNull();
		expect(bo.state().snapshot).not.toBeNull();

		host.destroy();
		bo.destroy();
	});

	test('shrinking seats compacts human players from higher slots into open lower slots', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('COMP1', 'marchwall', options(net, 'Ana'), { farmers: true }, 4);
		const bo = await Room.join('COMP1', options(net, 'Bo'));
		const cy = await Room.join('COMP1', options(net, 'Cy'));
		await until('all seated', () => bo.state().seat === 1 && cy.state().seat === 2);

		// Bo leaves, leaving seat 1 empty and Cy at seat 2.
		bo.destroy();
		await until('seat 1 freed', () => host.state().players.length === 2);

		// Shrink table to 2 seats: Cy must compact into seat 1.
		const ok = await host.configure({ seats: 2 });
		expect(ok).toBe(true);
		await until('Cy moved to seat 1', () => cy.state().seat === 1 && cy.state().room?.seats === 2);
		expect(host.state().players.map((p) => [p.seat, p.name])).toEqual([
			[0, 'Ana'],
			[1, 'Cy']
		]);

		host.destroy();
		cy.destroy();
	});

	test('toggling password on/off live in lobby controls newcomer access', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('PRIV2', 'emberholm', options(net, 'Ana'));
		expect(host.state().private).toBe(false);

		host.setPassword('moss-99');
		expect(host.state().private).toBe(true);

		const denied = await Room.join('PRIV2', options(net, 'Bo'));
		await until('Bo refused', () => denied.state().refusal === 'password');

		// Clearing password lets newcomers right in.
		host.setPassword(null);
		expect(host.state().private).toBe(false);
		const ok = await Room.join('PRIV2', options(net, 'Cy'));
		await until('Cy seated', () => ok.state().seat === 1);

		for (const r of [host, denied, ok]) r.destroy();
	});

	test('practice mode syncs bots automatically when changing seats or games', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host(
			'PRAC1',
			'marchwall',
			options(net, 'Ana', { practice: true }),
			{ farmers: true },
			3
		);
		await host.syncBots(2);
		await until('3 seated', () => host.state().players.length === 3);

		await host.configure({ seats: 5 });
		await until('5 seated', () => host.state().players.length === 5);

		await host.configure({ seats: 2 });
		await until('2 seated', () => host.state().players.length === 2);

		host.destroy();
	});
});
