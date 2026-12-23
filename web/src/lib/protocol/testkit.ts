/**
 * What the session tests share: loading a game's real wasm, room options with fast timers, and
 * waiting on rooms (describing them when a wait times out). Tests only; needs `just wasm`.
 */
import { loadGameSync, type BuildInfo, type GameId, type GameModule } from '#lib/engine/index.js';
import type { MemoryNetwork } from '#lib/net/link.js';
import { randomBot, type Room, type RoomOptions } from './room.js';
import { MemoryStore } from './store.js';

/** Loads game `id`'s wasm from the build (`just wasm`). */
export async function loadWasm(id: GameId, module: GameModule): Promise<BuildInfo> {
	const wasm = await Bun.file(
		new URL(`../engine/pkg/${id}/${id}_wasm_bg.wasm`, import.meta.url)
	).arrayBuffer();
	return loadGameSync(id, module, wasm);
}

export const FAST = { pingMs: 40, silenceMs: 400 };
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const snap = (r: Room) => r.state().snapshot;
export const done = (r: Room) => snap(r)?.stage.kind === 'done';

/** A browser's options with every timer short and a store of its own; its seat waits for moves. */
export function options(
	network: MemoryNetwork,
	name: string,
	extra: Partial<RoomOptions> = {}
): RoomOptions {
	return {
		network,
		store: new MemoryStore(),
		name,
		timing: FAST,
		censorMs: 1500,
		syncMs: 1500,
		botDelayMs: 0,
		claimStepMs: 150,
		hostGraceMs: 300,
		joinRetryMs: 100,
		seatHoldMs: 400,
		connectTimeoutMs: 300,
		giveUpMs: 20_000,
		...extra
	};
}

/** {@link options} for a seat that plays itself (`?bot=1`): the game's own bot, else a random move. */
export const botOptions = (
	network: MemoryNetwork,
	name: string,
	extra: Partial<RoomOptions> = {}
): RoomOptions => options(network, name, { autoplay: randomBot, ...extra });

/** One line about a room, for a timed-out wait. */
export function describeRoom(r: Room): string {
	const s = r.state();
	const n = s.snapshot;
	return `seat ${s.seat} ${s.phase} host=${s.isHost} epoch=${s.epoch} log=${n?.logLen} ${n?.stage.kind} ${n?.activity} waiting=${n?.waitingOn} mesh=${s.mesh} deposed=${s.deposed} busy=${s.busy} msg=${s.message} trace=${s.trace.slice(-3).join(' | ')}`;
}

/** Waits on the running test's rooms, describing each of them when a wait times out. */
export class Watcher {
	rooms: Room[] = [];
	readonly #describe: (r: Room) => string;
	readonly #ms: number;

	constructor(ms = 60_000, describe: (r: Room) => string = describeRoom) {
		this.#ms = ms;
		this.#describe = describe;
	}

	until = async (what: string, ok: () => boolean, ms = this.#ms) => {
		const t0 = Date.now();
		while (!ok()) {
			if (Date.now() - t0 > ms)
				throw new Error(
					`timed out waiting for ${what}\n${this.rooms.map(this.#describe).join('\n')}`
				);
			await sleep(10);
		}
	};
}
