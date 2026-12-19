/** Marchwall's engine module: its own WASM (`crates/games/marchwall/wasm`). Its bot runs in Rust. */
import init, {
	buildInfo,
	seatKey,
	initSync,
	Table,
	ScriptedTable
} from '../pkg/marchwall/marchwall_wasm.js';
import type { GameModule } from '../index.js';

export const marchwall: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	ScriptedTable
};
