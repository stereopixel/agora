/**
 * Keeping a table to the people meant to be there: private tables, removing a player (from the
 * lobby by the host, mid-game by everyone else's vote), locking, and flood limits. Real engine
 * (wasm), real session code, in-memory network. Needs `just wasm` first.
 */
import { beforeAll, describe, expect, test } from 'bun:test';
import { quayside } from '#lib/engine/games/quayside.js';
import { MemoryNetwork } from '#lib/net/link.js';
import { LINK_BURST, MAX_UNSEATED } from './host.js';
import { hostId, type ToPeer } from './messages.js';
import { randomBot, Room } from './room.js';
import { MemoryStore } from './store.js';
import { FAST, loadWasm, options, sleep, snap } from './testkit.js';

beforeAll(() => loadWasm('quayside', quayside));

async function until(what: string, ok: () => boolean, ms = 30_000) {
	const t0 = Date.now();
	while (!ok()) {
		if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}`);
		await sleep(10);
	}
}

const failed = (r: Room) => r.state().phase === 'failed';

describe('private tables', () => {
	test('a newcomer needs the password; the right one is seated', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host(
			'PRIVA',
			'quayside',
			options(net, 'Ana', { password: 'otter-rain' })
		);
		expect(host.state().private).toBe(true);

		const none = await Room.join('PRIVA', options(net, 'Bo'));
		await until('refused', () => failed(none));
		expect(none.state().refusal).toBe('password');
		expect(none.state().message).toContain('needs a password');

		const wrong = await Room.join('PRIVA', options(net, 'Cy', { password: 'otter-rail' }));
		await until('refused', () => failed(wrong));
		expect(wrong.state().refusal).toBe('password');
		expect(wrong.state().message).toBe('Wrong password.');

		const right = await Room.join('PRIVA', options(net, 'Di', { password: 'otter-rain' }));
		await until('seated', () => right.state().seat === 1);
		expect(host.state().players.map((p) => p.name)).toEqual(['Ana', 'Di']);
		// The host's own bots need no password.
		await host.addBot();
		await until('bot seated', () => host.state().players.length === 3);
		for (const r of [host, none, wrong, right]) r.destroy();
	}, 30_000);
});

describe('removing players', () => {
	test('the host removes someone from the lobby and they can’t come back', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('KICKL', 'quayside', options(net, 'Ana'));
		const store = new MemoryStore();
		const bo = await Room.join('KICKL', options(net, 'Bo', { store }));
		const cy = await Room.join('KICKL', options(net, 'Cy'));
		await until('seated', () => host.state().players.length === 3);
		await until('bo sees everyone', () => bo.state().players.length === 3);

		expect(host.kick(0)).toBe(false); // not the host's own seat
		expect(host.kick(1)).toBe(true);
		await until('bo told', () => failed(bo));
		expect(bo.state().refusal).toBe('removed');
		await until('seat freed', () => host.state().players.length === 2);
		await until('cy told', () => cy.state().players.length === 2);

		// The same browser (same client id) tries again: still removed.
		const again = await Room.join('KICKL', options(net, 'Bo', { store: new MemoryStore() }));
		// A fresh identity gets in…
		await until('a fresh identity sits down', () => again.state().seat !== null);
		// …unless the host locks the table.
		host.lock(true);
		expect(host.state().locked).toBe(true);
		const late = await Room.join('KICKL', options(net, 'Ed'));
		await until('refused', () => failed(late));
		expect(late.state().refusal).toBe('locked');
		for (const r of [host, bo, cy, again, late]) r.destroy();
	}, 30_000);

	test('a removed player reusing their identity is refused', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('BANNE', 'quayside', options(net, 'Ana'));
		// Join through a raw link with a fixed client id, twice.
		const hello = (client: string) => ({
			t: 'hello' as const,
			client,
			name: 'Mal',
			seat: null,
			bot: false,
			have: 0
		});
		const first = await net.connect(hostId('BANNE', 0));
		const got: ToPeer[] = [];
		first.onMessage = (m) => got.push(m as ToPeer);
		first.send(hello('mallory-1'));
		await until('seated', () => host.state().players.length === 2);
		host.kick(1);
		await until('told', () => got.some((m) => m.t === 'refuse'));
		const second = await net.connect(hostId('BANNE', 0));
		const got2: ToPeer[] = [];
		second.onMessage = (m) => got2.push(m as ToPeer);
		second.send(hello('mallory-1'));
		await until('refused', () => got2.some((m) => m.t === 'refuse'));
		expect(got2.find((m) => m.t === 'refuse')).toMatchObject({ code: 'removed' });
		expect(host.state().players.length).toBe(1);
		host.destroy();
	}, 30_000);

	test('the table votes a player off mid-game: a bot takes the seat and the game goes on', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host(
			'VOTEK',
			'quayside',
			options(net, 'Ana', { autoplay: randomBot }),
			{},
			4
		);
		const guests: Room[] = [];
		for (const name of ['Bo', 'Cy']) {
			guests.push(await Room.join('VOTEK', options(net, name, { autoplay: randomBot })));
		}
		// Di plays nothing at all: the table wants her gone.
		const di = await Room.join('VOTEK', options(net, 'Di'));
		const rooms = [host, ...guests, di];
		await until('seated', () => host.host!.full);
		host.start();
		await until('dealt', () => (snap(host)?.logLen ?? 0) > 8);

		await host.voteKick(3);
		await until('the vote is seen', () => snap(guests[0])?.kick?.voted.length === 1);
		expect(snap(guests[0])?.kick).toEqual({ seat: 3, voted: [0], needed: [0, 1, 2] });
		await guests[0].voteKick(3);
		await guests[1].voteKick(3);
		await until('di is told', () => di.state().phase === 'closed');
		expect(di.state().message).toContain('voted you off');
		await until('every replica plays seat 3', () => snap(host)?.handedOver.includes(3) ?? false);
		const rest = [host, ...guests];
		await until('the game ends', () => rest.every((r) => snap(r)?.stage.kind === 'done'), 120_000);
		expect(snap(host)?.kicked).toEqual([3]);
		expect(snap(host)?.handedOver).toEqual([3]);
		expect(snap(host)?.stage).toMatchObject({ kind: 'done', cheaters: [], abandoned: [] });
		expect(new Set(rest.map((r) => snap(r)?.digest)).size).toBe(1);
		for (const r of rooms) r.destroy();
	}, 180_000);
});

describe('flood limits', () => {
	test('a host keeps at most a few strangers waiting at once', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('CROWD', 'quayside', options(net, 'Ana'));
		const answers: ToPeer[][] = [];
		for (let i = 0; i <= MAX_UNSEATED; i++) {
			const link = await net.connect(hostId('CROWD', 0));
			const got: ToPeer[] = [];
			link.onMessage = (m) => got.push(m as ToPeer);
			answers.push(got);
		}
		await until('the extra one is turned away', () =>
			answers[MAX_UNSEATED].some((m) => m.t === 'refuse')
		);
		expect(answers[MAX_UNSEATED][0]).toMatchObject({ code: 'busy' });
		expect(answers.slice(0, MAX_UNSEATED).every((g) => !g.some((m) => m.t === 'refuse'))).toBe(
			true
		);
		host.destroy();
	}, 30_000);

	test('a link that floods the host is cut while the table plays on', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('FLOOD', 'quayside', options(net, 'Ana'));
		const bo = await Room.join('FLOOD', options(net, 'Bo'));
		await until('bo seated', () => bo.state().seat === 1);
		const link = await net.connect(hostId('FLOOD', 0));
		let closed = false;
		link.onClose = () => (closed = true);
		const t0 = Date.now();
		for (let i = 0; i < LINK_BURST * 2; i++) link.send({ t: 'ping' });
		await until('cut', () => closed);
		// Well before the silence timeout would have closed it anyway.
		expect(Date.now() - t0).toBeLessThan(FAST.silenceMs / 2);
		await sleep(100);
		expect(bo.state().phase).toBe('lobby');
		expect(host.state().players.length).toBe(2);
		for (const r of [host, bo]) r.destroy();
	}, 30_000);
});
