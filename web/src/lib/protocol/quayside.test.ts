/**
 * Quayside tables in one process: real engine (wasm, with its own bot), real session code,
 * in-memory network. Needs `just wasm` first.
 */
import { beforeAll, describe, expect, test } from 'bun:test';
import type { Stage } from '#lib/engine/index.js';
import { quayside } from '#lib/engine/games/quayside.js';
import type { PublicView } from '#lib/engine/quayside.js';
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

beforeAll(() => loadWasm('quayside', quayside));

const pub = (r: Room) => snap(r)?.public as PublicView | null;
/** A room, with this game's phase, for a timed-out wait. */
const describeRoom = (r: Room) => {
	const p = pub(r);
	return `${describeBase(r)} phase=${p?.phase} year=${p?.year} done=${p?.done} kept=${p?.kept} legal=${JSON.stringify(snap(r)?.legal).slice(0, 120)}`;
};
const watcher = new Watcher(90_000, describeRoom);
const until = watcher.until;

async function table(code: string) {
	const net = new MemoryNetwork();
	const stores = [0, 1, 2, 3].map(() => new MemoryStore());
	const host = await Room.host(
		code,
		'quayside',
		botOptions(net, 'Ana', { store: stores[0] }),
		{},
		4
	);
	const rooms = [host];
	for (const [i, name] of ['Bo', 'Cy', 'Di'].entries())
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
 * Moves that can honestly lose a race: an offer answered or made just as a deal changed things,
 * or a trading move that arrives once building (a sealed phase) has begun.
 */
const RACES =
	/no_offer|stale_offer|not_yours|not_theirs|not_to_you|already_done|already_taken|no_taker|not_your_turn|wrong_phase|phase is sealed/;

function expectAgreement(rooms: Room[]) {
	expect(new Set(rooms.map((r) => snap(r)?.digest)).size).toBe(1);
	for (const r of rooms) expect(snap(r)?.stage).toEqual(CLEAN);
	for (const inc of rooms[0].client.replica!.incidents) {
		expect(inc.receipt.status).toBe('rejected');
		expect(inc.receipt.reason ?? '').toMatch(RACES);
	}
}

describe('Quayside over the session layer', () => {
	test('four seats play six years with the engine bot and agree', async () => {
		const t = await table('QUAYS');
		expect(t.rooms[0].state().room?.seats).toBe(4);
		await until('the game ends', () => t.rooms.every(done));
		expectAgreement(t.rooms);
		const p = pub(t.rooms[1])!;
		expect(p.history.length).toBe(6);
		expect(p.outcome?.length).toBe(4);
		expect(p.shops.reduce((a, b) => a + b, 0)).toBeGreaterThan(30);
		for (const r of t.rooms) r.destroy();
	}, 180_000);

	test("an offer to anyone is taken and the sender's bot picks a taker", async () => {
		const t = await table('QOPEN');
		const gift = (r: Room) =>
			(pub(r)?.deals ?? []).find((d) => d.offer.from === 0 && d.offer.give.money === 20_000);
		// Each year's trading, offer 20,000 to anyone for nothing: some bot takes it, and seat 0's
		// bot picks a taker (unless trading ends first; then try again next year).
		for (let year = 0; year < 6 && !gift(t.rooms[0]); year++) {
			await until(`trading in year ${year + 1}`, () => {
				const p = pub(t.rooms[0]);
				return !!p && (p.year > year || (p.year === year && p.phase === 'trading'));
			});
			if (pub(t.rooms[0])?.phase === 'trading')
				await t.rooms[0]
					.act({
						type: 'offer',
						to: null,
						give: { lots: [], tiles: [], money: 20_000, trades: [] },
						take: { lots: [], tiles: [], money: 0, trades: [] }
					})
					.catch(() => {});
			await until(
				'the trading ends',
				() => pub(t.rooms[0])?.phase !== 'trading' || !!gift(t.rooms[0])
			);
		}
		const deal = gift(t.rooms[0]);
		expect(deal).toBeTruthy();
		expect([1, 2, 3]).toContain(deal!.offer.to!);
		await until('the game ends', () => t.rooms.every(done));
		expectAgreement(t.rooms);
		for (const r of t.rooms) r.destroy();
	}, 240_000);

	test('a guest reloads while trading and resumes its seat', async () => {
		const t = await table('QTRAD');
		await until('trading', () => pub(t.rooms[0])?.phase === 'trading', 60_000);
		const old = t.rooms[2];
		old.destroy();
		const at = old.client.replica?.length;
		const back = await Room.join(t.code, botOptions(t.net, 'Cy', { store: t.stores[2] }));
		t.rooms[2] = back;
		watcher.rooms = t.rooms;
		expect(back.state().seat).toBe(2);
		await until('the game ends', () => t.rooms.every(done));
		// The page that left must stay silent: a second signer for one seat forks its chain.
		expect(old.client.replica?.length).toBe(at);
		expectAgreement(t.rooms);
		for (const r of t.rooms) r.destroy();
	}, 180_000);
});
