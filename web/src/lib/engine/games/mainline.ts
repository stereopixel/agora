/** Mainline's engine module: its own WASM (`crates/games/mainline/wasm`). */
import init, {
	buildInfo,
	seatKey,
	initSync,
	Table,
	ScriptedTable
} from '../pkg/mainline/mainline_wasm.js';
import { mainlineAutoMoves } from '../mainline.js';
import type { Autoplay, GameModule } from '../index.js';

export const mainline: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	ScriptedTable,
	auto: mainlineAutoMoves as Autoplay
};
