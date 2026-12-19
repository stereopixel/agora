/** Quayside's engine module: its own WASM (`crates/games/quayside/wasm`). Its bot runs in Rust. */
import init, {
	buildInfo,
	seatKey,
	initSync,
	Table,
	ScriptedTable
} from '../pkg/quayside/quayside_wasm.js';
import type { GameModule } from '../index.js';

export const quayside: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	ScriptedTable
};
