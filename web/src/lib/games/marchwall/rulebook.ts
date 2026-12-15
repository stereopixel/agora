/** The rulebook's pictures: a tile layout by its id (`tiles.json`), for the pages' art. */
import { LAYOUTS } from '#lib/engine/marchwall.js';

export function layoutOf(id: string): number {
	const i = LAYOUTS.findIndex((t) => t.id === id);
	if (i < 0) throw new Error(`no Marchwall tile ${id}`);
	return i;
}
