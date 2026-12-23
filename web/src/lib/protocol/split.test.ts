/**
 * A table that splits: only the side with more than half of its people plays on, the other waits
 * and joins it, and at no moment do two seats hold logs that differ. Needs `just wasm`.
 */
import { afterEach, beforeAll, describe, expect, test } from 'bun:test';
import { quayside } from '#lib/engine/games/quayside.js';
import { MemoryNetwork } from '#lib/net/link.js';
import { Room, type RoomOptions } from './room.js';
import { MemoryStore } from './store.js';
import { botOptions, done, loadWasm, sleep, snap, Watcher } from './testkit.js';

beforeAll(async () => {
	await loadWasm('quayside', quayside);
});

const watcher = new Watcher(40_000);
const until = watcher.until;
let checking: ReturnType<typeof setInterval> | null = null;
let broken: string | null = null;

afterEach(() => {
	if (checking) clearInterval(checking);
	for (const r of watcher.rooms) close(r);
	watcher.rooms = [];
	expect(broken).toBeNull();
});

const len = (r: Room) => r.client.replica?.length ?? 0;

/** Rooms closed by a test: nothing to compare any more. */
const gone = new Set<Room>();
const close = (r: Room) => {
	gone.add(r);
	r.destroy();
};

/** Every seat's log, as far as each goes, is the same one. */
function differ(rooms: Room[]): string | null {
	const here = rooms.filter((r) => !gone.has(r) && len(r) > 0);
	for (const a of here)
		for (const b of here) {
			const n = Math.min(len(a), len(b));
			if (a.client.replica?.digestAt(n) !== b.client.replica?.digestAt(n))
				return `seats ${a.state().seat} and ${b.state().seat} differ at ${n}`;
			if (snap(a)?.stage.kind === 'halted') return `seat ${a.state().seat} halted`;
		}
	return null;
}

/** `n` browsers (`P0`…) at a dealt table, playing themselves; their logs are compared throughout. */
async function dealt(code: string, n: number, extra: Partial<RoomOptions> = {}) {
	const net = new MemoryNetwork();
	const opts = Array.from({ length: n }, (_, i) =>
		botOptions(net.as(`P${i}`), `P${i}`, {
			store: new MemoryStore(),
			botDelayMs: 25,
			hostGraceMs: 900,
			...extra
		})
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
	await until('some play', () => rooms.every((r) => len(r) > 30));
	await until('the mesh', () => rooms.every((r) => r.state().mesh.length === n - 1));
	broken = null;
	checking = setInterval(() => (broken ??= differ(rooms)), 25);
	return { net, opts, rooms };
}

/** The side at `seats` waits: paused at its host, or looking for enough people to have one. */
const waits = (rooms: Room[], seats: number[]) =>
	seats.every((s) => rooms[s].state().paused || rooms[s].state().awaiting === 'others');

describe('a table that splits', () => {
	test('the host is on the small side: the others go on, and it joins them', async () => {
		const { net, rooms } = await dealt('SPLT1', 3);
		net.split(['P0'], ['P1', 'P2']);
		await until('the host waits', () => waits(rooms, [0]));
		const at = len(rooms[0]);
		await until('one of the others hosts', () => rooms[1].isHost || rooms[2].isHost);
		await until(
			'they are at the table',
			() => !rooms[1].state().paused && !rooms[2].state().paused
		);
		const theirs = len(rooms[1]);
		// Seat 0 holds up the game sooner or later, but what the two can do is logged.
		await sleep(500);
		expect(len(rooms[0])).toBe(at);
		expect(len(rooms[1])).toBeGreaterThanOrEqual(theirs);
		net.heal();
		await until('it joined them', () => !rooms[0].isHost && !rooms[0].state().paused);
		await until('the game ends', () => rooms.every(done));
		expect(differ(rooms)).toBeNull();
	}, 90_000);

	test('the host is on the big side: it goes on, and the lost one catches up', async () => {
		const { net, rooms } = await dealt('SPLT2', 3);
		net.split(['P0', 'P1'], ['P2']);
		await until('the lost one waits', () => waits(rooms, [2]));
		await sleep(1500);
		expect(rooms.map((r) => r.isHost)).toEqual([true, false, false]);
		expect(rooms[0].state().paused).toBe(false);
		net.heal();
		await until('the game ends', () => rooms.every(done));
		expect(rooms[0].state().epoch).toBe(0);
	}, 90_000);

	test('two and two: the side with the lowest seat goes on, whoever hosts', async () => {
		const { net, rooms } = await dealt('SPLT3', 4);
		net.split(['P0', 'P3'], ['P1', 'P2']);
		await until('the other half waits', () => waits(rooms, [1, 2]));
		await sleep(1000);
		expect(rooms.map((r) => r.isHost)).toEqual([true, false, false, false]);
		expect(rooms[0].state().paused).toBe(false);
		net.heal();
		await until('the game ends', () => rooms.every(done));
	}, 90_000);

	test('two people: the guest waits for the host instead of taking over', async () => {
		const { net, rooms } = await dealt('SPLT4', 2);
		net.split(['P0'], ['P1']);
		await until('the guest waits', () => waits(rooms, [1]));
		await sleep(1000);
		expect(rooms[1].isHost).toBe(false);
		expect(rooms[0].state().paused).toBe(false);
		net.heal();
		await until('the game ends', () => rooms.every(done));
	}, 90_000);

	test('nobody has enough: everyone waits, nothing is logged, then it all goes on', async () => {
		const { net, rooms } = await dealt('SPLT5', 3);
		net.split(['P0'], ['P1'], ['P2']);
		await until('all wait', () => waits(rooms, [0, 1, 2]));
		const at = rooms.map(len);
		await sleep(1500);
		expect(rooms.map(len)).toEqual(at);
		net.heal();
		await until('the game ends', () => rooms.every(done));
	}, 90_000);

	test('a move made on the small side is not lost', async () => {
		const { net, rooms } = await dealt('SPLT6', 3);
		// Cut the host off the moment it has something to say: the others may have stored it or not.
		await until('it wants to say something', () => rooms[0].client.busy);
		const waiting = [...rooms[0].client.replica!.outbox];
		net.split(['P0'], ['P1', 'P2']);
		await until('the host waits', () => waits(rooms, [0]));
		await until('the others go on', () => rooms.slice(1).some((r) => r.isHost));
		net.heal();
		await until('it is logged everywhere', () =>
			rooms.every((r) => r.client.replica!.has(waiting[0]))
		);
	}, 90_000);

	test('leaving a paused table does not close it for the others', async () => {
		const { net, rooms, opts } = await dealt('SPLT7', 5);
		net.split(['P0', 'P1'], ['P2', 'P3', 'P4']);
		await until('the small side waits', () => waits(rooms, [0, 1]));
		gone.add(rooms[0]);
		await rooms[0].leave();
		expect(await opts[0].store.load('SPLT7')).toBeNull();
		await sleep(300);
		expect(rooms[1].state().phase).not.toBe('closed');
		net.heal();
		await until('seat 1 is with the others', () => {
			const s = rooms[1].state();
			return s.phase === 'playing' && !s.paused && s.epoch > 0;
		});
	}, 90_000);

	test('a reload while a move is being logged keeps what it promised', async () => {
		const { net, rooms, opts } = await dealt('SPLT8', 3);
		for (let i = 0; i < 4; i++) {
			const seat = i % 3;
			close(rooms[seat]);
			// As abruptly as a closing page: what it hadn't said yet is never said.
			await sleep(60);
			rooms[seat] = await Room.join('SPLT8', opts[seat]);
			await until('back', () => rooms.every((r) => !r.state().paused && r.client.connected));
		}
		net.heal();
		await until('the game ends', () => rooms.every(done));
	}, 90_000);
});

describe('splits at random', () => {
	/** Small seeded generator, so a failing run can be repeated. */
	const dice = (seed: number) => () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
	// `SEEDS=20-60` tries others.
	const [lo, hi] = (process.env.SEEDS ?? '1-4').split('-').map(Number);
	for (let seed = lo; seed <= hi; seed++) {
		const n = 3 + ((seed - 1) % 3);
		test(`seed ${seed}, ${n} people: one log, always, and the game ends`, async () => {
			const roll = dice(seed);
			const code = `RAND${seed}`;
			const { net, rooms, opts } = await dealt(code, n, { hostGraceMs: 300 });
			for (let round = 0; round < 10; round++) {
				const sides: string[][] = [[], [], []];
				for (let s = 0; s < n; s++) sides[Math.floor(roll() * 3)].push(`P${s}`);
				net.split(...sides);
				await sleep(roll() * 1200);
				if (roll() < 0.4) {
					const s = Math.floor(roll() * rooms.length);
					close(rooms[s]);
					await sleep(roll() * 200);
					rooms[s] = await Room.join(code, opts[s]);
				}
				if (round === 5 && n > 3) {
					// Someone leaves for good: the table is one person smaller from there on.
					net.heal();
					await until('whole again', () => rooms.every((r) => !r.state().paused));
					const s = Math.floor(roll() * rooms.length);
					const [left] = rooms.splice(s, 1);
					opts.splice(s, 1);
					gone.add(left);
					await left.leave('bot');
				}
				if (roll() < 0.6) net.heal();
				await sleep(roll() * 600);
				expect(broken).toBeNull();
			}
			net.heal();
			await until('the game ends', () => rooms.every(done));
			expect(differ(rooms)).toBeNull();
			expect(new Set(rooms.map((r) => snap(r)?.digest)).size).toBe(1);
		}, 120_000);
	}
});

describe('an invite to a game that moved to another host', () => {
	test('says it has started, after a takeover and after the host reloads again and again', async () => {
		const { net, rooms, opts } = await dealt('MOVED', 3);
		const ask = async () => {
			const { preview, close } = await Room.peek('MOVED', net, { timeoutMs: 2000 });
			close();
			return preview;
		};
		expect((await ask()).started).toBe(true);
		close(rooms[0]);
		await until('someone took over', () => rooms.slice(1).some((r) => r.isHost));
		expect(await ask()).toMatchObject({ started: true, game: 'quayside', seats: 3 });
		rooms[0] = await Room.join('MOVED', opts[0]);
		for (let i = 0; i < 4; i++) {
			await until('all back', () => rooms.every((r) => r.client.connected && !r.state().paused));
			const h = rooms.findIndex((r) => r.isHost);
			close(rooms[h]);
			rooms[h] = await Room.join('MOVED', opts[h]);
			await until('hosting', () => rooms.some((r) => r.isHost && !r.host!.syncing));
		}
		expect(Math.max(...rooms.map((r) => r.state().epoch))).toBeGreaterThanOrEqual(5);
		expect((await ask()).started).toBe(true);
		// Someone who skips the invite page is told the same.
		const late = await Room.join('MOVED', botOptions(net, 'Late'));
		await until('told', () => late.state().phase === 'failed');
		expect(late.state().refusal).toBe('started');
		late.destroy();
	}, 60_000);

	test('still says nobody is there when nobody is', async () => {
		const net = new MemoryNetwork();
		expect(Room.peek('NOONE', net, { timeoutMs: 500 })).rejects.toMatchObject({
			kind: 'unavailable'
		});
	});
});
