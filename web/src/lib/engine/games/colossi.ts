/** Colossi's engine module: its own WASM (`crates/games/colossi/wasm`). */
import init, {
	buildInfo,
	seatKey,
	initSync,
	Table,
	ScriptedTable
} from '../pkg/colossi/colossi_wasm.js';
import { colossiAutoMoves } from '../colossi.js';
import type { Autoplay, GameModule } from '../index.js';

export const colossi: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	ScriptedTable,
	auto: colossiAutoMoves as Autoplay
};
