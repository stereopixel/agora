/** Loading an effect's code: each table downloads only what it plays. Browser-only (Vite globs). */
import type { FxModule } from './vendor/pixelfx/core/index.js';
import { FX, type FxId } from './fx.js';

const MODULES = {
	...import.meta.glob<FxModule>('./vendor/pixelfx/fx/*/*.js'),
	...import.meta.glob<FxModule>(['./effects/*.js', '!./effects/dice-timing.js'])
};

/** Loads an effect's module (each table downloads only what it plays). */
export async function loadFx(id: FxId): Promise<FxModule> {
	const src = FX[id].src;
	const key = src.includes('/') ? `./vendor/pixelfx/fx/${src}.js` : `./effects/${src}.js`;
	const load = MODULES[key];
	if (!load) throw new Error(`no effect ${src}`);
	return load();
}
