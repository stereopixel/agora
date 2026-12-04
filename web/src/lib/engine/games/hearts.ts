/** Hearts' engine module: its own WASM (`crates/games/hearts/wasm`) and automatic moves. */
import init, { buildInfo, seatKey, initSync, Table } from '../pkg/hearts/hearts_wasm.js';
import { heartsAutoMoves } from '../hearts.js';
import type { Autoplay, GameModule } from '../index.js';

export const hearts: GameModule = {
	init: () => init(),
	initSync: (opts) => initSync(opts),
	buildInfo,
	seatKey,
	Table,
	auto: heartsAutoMoves as Autoplay
};
