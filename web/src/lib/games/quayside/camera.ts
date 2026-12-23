/** Where a phone's camera looks on the town. Pure. */
import { IDENTITY, MAX_SCALE, type PanZoomState } from '#lib/design/table/pan-zoom.js';
import type { View } from '../fit.js';
import { framing, TOWN_PORTRAIT, type TownLayout } from './town.js';

export interface FocusCtx {
	town: TownLayout;
	/** The board anchors a story's step is about, while one is told. */
	step: readonly string[] | null;
	/** What a tutorial step points at. */
	tutorial: string | null;
	/** The lots of the trade in hand, and the height of the panel over the town's lower part. */
	trade: readonly number[];
	under: number;
}

/**
 * The lots that matter now, framed: the story's first, then the tutorial's, then the trade's. A
 * story's step keeps the town around it in view; the others frame their lots closely.
 */
export function focusOf({ town, step, tutorial, trade, under }: FocusCtx) {
	if (step) {
		const lots = step.flatMap((a) => /data-lot="(\d+)"/.exec(a)?.[1] ?? []).map(Number);
		return framing(town, lots, 1.8, 8);
	}
	const lesson = /^lot:(\d+)$/.exec(tutorial ?? '')?.[1];
	return framing(town, lesson === undefined ? trade : [Number(lesson)], 0.7, under + 8);
}

/** A portrait town opens on its built-up core, as wide as the screen. */
export function openingView(base: View): PanZoomState {
	const core = TOWN_PORTRAIT.core.x1 - TOWN_PORTRAIT.core.x0;
	return { scale: Math.max(1, Math.min(MAX_SCALE, base.w / core)), tx: 0, ty: 0 };
}

export { IDENTITY };
