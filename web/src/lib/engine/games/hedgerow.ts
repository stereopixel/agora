/** Hedgerow's engine module: its own WASM (`crates/games/hedgerow/wasm`). */
import init, {
	buildInfo,
	seatKey,
	initSync,
	Table,
	ScriptedTable
} from '../pkg/hedgerow/hedgerow_wasm.js';
import { hedgerowAutoMoves } from '../hedgerow.js';
import type { Autoplay, GameModule } from '../index.js';

export const hedgerow: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	ScriptedTable,
	auto: hedgerowAutoMoves as Autoplay
};
