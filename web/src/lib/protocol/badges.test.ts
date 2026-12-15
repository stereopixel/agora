/**
 * Entitlement badges and looks over a whole table: real engine (wasm), real session code,
 * in-memory network. A seat's badge and look ride in its signed Join; every other seat checks
 * the badge against the server's key and works out the same skins. Needs `just wasm` first.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { hearts } from '#lib/engine/games/hearts.js';
import type { ServerKey } from '#lib/engine/index.js';
import { MemoryNetwork } from '#lib/net/link.js';
import { forcePaidRules, resolveLooks } from '#lib/skins/resolve.js';
import { Room, type RoomOptions } from './room.js';
import { botOptions, loadWasm, sleep } from './testkit.js';

beforeAll(() => loadWasm('hearts', hearts));

const seed = (b: number) => new Uint8Array(32).fill(b);

const privateKey = (s: Uint8Array) =>
	createPrivateKey({
		key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), s]),
		format: 'der',
		type: 'pkcs8'
	});

/** Signs tokens the way the server does (server/src/lib/entitlements.ts). */
function issue(serverSeed: Uint8Array, kid: string, key: string, items: string[]): string {
	const payload = Buffer.from(JSON.stringify({ kid, key, items }));
	const sig = sign(
		null,
		Buffer.concat([Buffer.from('agora-ent-v1\0'), payload]),
		privateKey(serverSeed)
	);
	return `${payload.toString('base64url')}.${sig.toString('base64url')}`;
}

const SERVER = seed(40);
const SERVER_PK = createPublicKey(privateKey(SERVER))
	.export({ format: 'der', type: 'spki' })
	.subarray(-32)
	.toString('hex');
const keys = (): ServerKey[] => [{ kid: 'k1', pk: SERVER_PK }];
const OTHER_KEY = 'ab'.repeat(32);

/** How a seat gets its token: issued for the key it asks with, or a fixed one. */
type Badge = ((seatKey: string) => string) | null;

function options(net: MemoryNetwork, name: string, badge: Badge, look: string[] = []): RoomOptions {
	return botOptions(net, name, {
		entitlementKeys: keys(),
		badge: async (key) => badge?.(key) ?? null,
		look: () => look
	});
}

/** Seats four browsers (seat n gets `badges[n]` and `looks[n]`), deals, waits for every Join. */
async function table(code: string, badges: Badge[], looks: string[][] = []) {
	const net = new MemoryNetwork();
	const host = await Room.host(code, 'hearts', options(net, 'Ana', badges[0]!, looks[0]), {
		targetScore: 15
	});
	const rooms = [host];
	for (const [i, name] of ['Bo', 'Cy', 'Di'].entries())
		rooms.push(await Room.join(code, options(net, name, badges[i + 1]!, looks[i + 1])));
	const t0 = Date.now();
	while (!host.host!.full) {
		if (Date.now() - t0 > 20_000) throw new Error('nobody sat down');
		await sleep(10);
	}
	host.start();
	const allJoined = (r: Room) =>
		r.state().snapshot?.fingerprints.every((f) => typeof f === 'string') ?? false;
	while (!rooms.every(allJoined)) {
		if (Date.now() - t0 > 30_000) throw new Error('seats never joined');
		await sleep(10);
	}
	return rooms;
}

describe('entitlement badges', () => {
	test('every seat sees what each account owns; forged and copied tokens show nothing', async () => {
		const rooms = await table('BADGE', [
			(key) => issue(SERVER, 'k1', key, ['hearts-back-ember']),
			// Seat 1 copied a token issued for another seat's key.
			() => issue(SERVER, 'k1', OTHER_KEY, ['hearts-back-ember']),
			// Seat 2's token wasn't signed by the server.
			(key) => issue(seed(99), 'k1', key, ['hearts-table-felt']),
			null
		]);
		for (const r of rooms) {
			expect(r.state().badges).toEqual([{ items: ['hearts-back-ember'] }, null, null, null]);
		}
		for (const r of rooms) r.destroy();
	}, 60_000);
});

describe('looks', () => {
	// The paid rules, as after launch.
	beforeAll(() => forcePaidRules(true));
	afterAll(() => forcePaidRules(null));

	test('every seat shows the same skins: free ones, owned ones, and defaults for the rest', async () => {
		const rooms = await table(
			'LOOKS',
			[null, null, null, (key) => issue(SERVER, 'k1', key, ['hearts-pack-club'])],
			[
				// The creator: a free table and a free back.
				['hearts-table-midnight', 'hearts-back-graphite'],
				// A free back, and a table that isn't seat 0's to pick.
				['hearts-back-graphite', 'hearts-table-felt'],
				// A paid back nobody bought for this seat.
				['hearts-back-ember'],
				// A back owned through a pack.
				['hearts-back-lagoon']
			]
		);
		const shown = rooms.map((r) => {
			const s = r.state();
			const skins = resolveLooks('hearts', 4, s.looks, s.badges);
			return skins.shown.map((by) => [by.table!.id, by.cardBack!.id]);
		});
		const want = [
			['hearts-table-midnight', 'hearts-back-graphite'],
			['hearts-table-midnight', 'hearts-back-graphite'],
			['hearts-table-midnight', 'hearts-back-iris'],
			['hearts-table-midnight', 'hearts-back-lagoon']
		];
		for (const s of shown) expect(s).toEqual(want);
		for (const r of rooms) r.destroy();
	}, 60_000);
});
