/** Taproom's engine module: its own WASM (`crates/games/taproom/wasm`). */
import init, {
	buildInfo,
	seatKey,
	initSync,
	Table,
	ScriptedTable
} from '../pkg/taproom/taproom_wasm.js';
import { taproomAutoMoves } from '../taproom.js';
import type { Autoplay, GameModule } from '../index.js';

export const taproom: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	ScriptedTable,
	auto: taproomAutoMoves as Autoplay
};
