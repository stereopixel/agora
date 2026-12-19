/** Driftwake's engine ship part: its own WASM (`crates/games/driftwake/wasm`). */
import init, {
	buildInfo,
	seatKey,
	initSync,
	Table,
	ScriptedTable
} from '../pkg/driftwake/driftwake_wasm.js';
import { driftwakeAutoMoves } from '../driftwake.js';
import type { Autoplay, GameModule } from '../index.js';

export const driftwake: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	ScriptedTable,
	auto: driftwakeAutoMoves as Autoplay
};
