/** Emberholm's engine module: its own WASM (`crates/games/emberholm/wasm`). Its bot runs in Rust. */
import init, {
	buildInfo,
	seatKey,
	initSync,
	Table,
	ScriptedTable
} from '../pkg/emberholm/emberholm_wasm.js';
import type { GameModule } from '../index.js';

export const emberholm: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	ScriptedTable
};
