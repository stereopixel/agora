/**
 * What players show each other beside their names (M10): the profile rides in the hello, the
 * host checks it, and every receiver checks it again. Real engine, in-memory network. Needs
 * `just wasm` first.
 */
import { beforeAll, describe, expect, test } from 'bun:test';
import { quayside } from '#lib/engine/games/quayside.js';
import { MemoryNetwork } from '#lib/net/link.js';
import { hostId, MAX_PROFILE_JSON, seatProfile } from './messages.js';
import { Room } from './room.js';
import { loadWasm, options, sleep } from './testkit.js';

beforeAll(() => loadWasm('quayside', quayside));

async function until(what: string, ok: () => boolean, ms = 10_000) {
	const t0 = Date.now();
	while (!ok()) {
		if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}`);
		await sleep(10);
	}
}

const ANA = { avatar: '1.2.3.4.0', title: 'Harbour Baron', motto: 'Quayside first', pins: [] };

describe('profiles at the table', () => {
	test('every seat sees the others’ profiles; bots show none', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('PROFA', 'quayside', options(net, 'Ana', { profile: ANA }));
		const bo = await Room.join(
			'PROFA',
			options(net, 'Bo', {
				profile: {
					avatar: '0.0.0.0.0',
					title: 'Newcomer',
					// A direction override and a link are dropped on the way.
					motto: 'hi‮there www.example.com',
					pins: ['quayside.win', 'not a pin']
				}
			})
		);
		await until('seated', () => bo.state().seat === 1);
		await host.addBot();
		await until('roster', () => bo.state().players.length === 3);
		for (const r of [host, bo]) {
			const [a, b, bot] = r.state().players;
			expect(a?.profile).toEqual(ANA);
			expect(b?.profile).toEqual({
				avatar: '0.0.0.0.0',
				title: 'Newcomer',
				motto: 'hithere',
				pins: ['quayside.win']
			});
			expect(bot?.bot).toBe(true);
			expect(bot?.profile).toBeUndefined();
		}
		for (const r of [host, bo]) r.destroy();
	}, 20_000);

	test('an oversized or malformed profile leaves just the name', async () => {
		const net = new MemoryNetwork();
		const host = await Room.host('PROFB', 'quayside', options(net, 'Ana'));
		const join = async (client: string, name: string, profile: unknown) => {
			const link = await net.connect(hostId('PROFB', 0));
			link.send({
				t: 'hello',
				client,
				name,
				profile,
				seat: null,
				bot: false,
				have: 0
			});
		};
		await join('big-1', 'Big', { ...ANA, motto: 'x'.repeat(MAX_PROFILE_JSON) });
		await join('odd-1', 'Odd', ['not', 'an', 'object']);
		await until('seated', () => host.state().players.length === 3);
		const [, big, odd] = host.state().players;
		expect(big?.name).toBe('Big');
		expect(big?.profile).toBeUndefined();
		expect(odd?.name).toBe('Odd');
		expect(odd?.profile).toBeUndefined();
		host.destroy();
	}, 20_000);

	test('a bad avatar code is dropped, the rest kept', () => {
		expect(seatProfile({ avatar: 'v9.<script>', title: 'Wildcard' })).toEqual({
			avatar: '',
			title: 'Wildcard',
			motto: '',
			pins: []
		});
		expect(seatProfile(null)).toBeUndefined();
		expect(seatProfile('Ana')).toBeUndefined();
	});
});
