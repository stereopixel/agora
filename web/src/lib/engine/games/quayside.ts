/** Quayside's engine module: its own WASM (`crates/games/quayside/wasm`). Its bot runs in Rust. */
import init, {
	buildInfo,
	businesses as wasmBusinesses,
	seatKey,
	initSync,
	Table,
	ScriptedTable
} from '../pkg/quayside/quayside_wasm.js';
import type { Business, LotState } from '../quayside.js';
import type { GameModule } from '../index.js';

export const quayside: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	ScriptedTable
};

/** R7.1–R7.3 by the rules themselves: the businesses a town of `lots` makes (after `init`). */
export function businesses(lots: LotState[]): Business[] {
	return JSON.parse(wasmBusinesses(JSON.stringify(lots))) as Business[];
}
