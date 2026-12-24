/**
 * Each game's table UI, by game id, loaded on demand: the room page renders the `Table` it gets
 * from {@link loadGameUi}. A game's engine and metadata are registered in `#lib/engine/index.ts`;
 * each game ends up as its own chunks (UI, bindings and WASM) that only its tables fetch.
 */
import type { Component } from 'svelte';
import type { GameId } from '#lib/engine/index.js';
import { isGameId } from '#lib/engine/index.js';
import type { RoomState } from '#lib/protocol/room.js';
import type { Skins } from '#lib/skins/resolve.js';

/**
 * How a seat leaves. `bot`: a bot plays it on. `end`: the game ends for everyone (this seat
 * forfeits). `save`: a practice table is left as it is, to come back to.
 */
export type LeaveMode = 'bot' | 'end' | 'save';

/** What the room page gives every game's table; `A` is the game's action type. */
export interface TableProps<A = never> {
	rs: RoomState;
	/** Sends a move. Throws RuleError. (A method, so a table typed for its own actions fits.) */
	act(action: A): Promise<void>;
	leave: (mode: LeaveMode) => void;
	/**
	 * Votes to end the game because `seats` hold up the table. It ends once every other person
	 * at the table agrees. Throws RuleError if the table isn't waiting on them.
	 */
	voteStall: (seats: number[]) => Promise<void>;
	/** Votes to remove `seat`'s player: once everyone else agrees, a bot takes the seat. */
	voteKick?: (seat: number) => Promise<void>;
	/** Where "New table" and the logo lead (the design prototype keeps you inside it). */
	home?: string;
	/** Practice tables offer to deal a fresh game. */
	again?: { label: string; onclick: () => void } | null;
	/** Just this player and bots, in this browser. */
	practice?: boolean;
	/**
	 * What every seat shows (`skins/resolve.ts`): `room` is already applied around the table;
	 * a game puts `seats[n]` on seat n's own things (card backs, pieces). Absent: defaults.
	 */
	skins?: Skins;
}

export interface GameUi {
	Table: Component<TableProps>;
}

/** Keyed by every {@link GameId}: a game without a table is a type error. */
const GAME_UI: Record<GameId, () => Promise<GameUi>> = {
	quayside: async () => ({ Table: (await import('./quayside/QuaysideTable.svelte')).default }),
	emberholm: async () => ({ Table: (await import('./emberholm/EmberholmTable.svelte')).default }),
	briarwood: async () => ({ Table: (await import('./briarwood/BriarwoodTable.svelte')).default }),
	driftwake: async () => ({ Table: (await import('./driftwake/DriftwakeTable.svelte')).default }),
	marchwall: async () => ({ Table: (await import('./marchwall/MarchwallTable.svelte')).default }),
	taproom: async () => ({ Table: (await import('./taproom/TaproomTable.svelte')).default }),
	mainline: async () => ({ Table: (await import('./mainline/MainlineTable.svelte')).default }),
	colossi: async () => ({ Table: (await import('./colossi/ColossiTable.svelte')).default }),
	hedgerow: async () => ({ Table: (await import('./hedgerow/HedgerowTable.svelte')).default })
};

const cache = new Map<string, Promise<GameUi>>();

/** A game's table UI. Rejects for a game this build doesn't have. */
export function loadGameUi(id: string): Promise<GameUi> {
	let p = cache.get(id);
	if (!p) {
		const load = isGameId(id) ? GAME_UI[id] : undefined;
		if (!load) return Promise.reject(new Error(`This site doesn't have the game "${id}".`));
		p = load();
		p.catch(() => cache.delete(id));
		cache.set(id, p);
	}
	return p;
}
