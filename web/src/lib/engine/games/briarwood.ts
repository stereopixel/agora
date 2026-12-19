/** Briarwood's engine module: its own WASM (`crates/games/briarwood/wasm`). */
import init, {
	buildInfo,
	seatKey,
	initSync,
	ScriptedTable,
	Table
} from '../pkg/briarwood/briarwood_wasm.js';
import { briarwoodAutoMoves } from '../briarwood.js';
import type { Autoplay, GameModule } from '../index.js';

export const briarwood: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	ScriptedTable,
	auto: briarwoodAutoMoves as Autoplay
};
