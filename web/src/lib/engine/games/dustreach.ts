/** Dustreach's engine module: its own WASM (`crates/games/dustreach/wasm`). */
import init, { buildInfo, seatKey, initSync, Table } from '../pkg/dustreach/dustreach_wasm.js';
import { dustreachAutoMoves } from '../dustreach.js';
import type { Autoplay, GameModule } from '../index.js';

export const dustreach: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	auto: dustreachAutoMoves as Autoplay
};
