/** Where a story's anchor is on screen now (`MotionLayer`). */
export interface Box {
	x: number;
	y: number;
	w: number;
	h: number;
}
/**
 * The first of `selectors` with an element on screen, as a box in the viewport. With `clamp`,
 * an element its table region (`data-region`, the board) has scrolled out of view still counts,
 * pulled in to that region's nearest edge: a coin from a lot off the phone's screen starts there.
 */
export function boxOf(selectors: readonly string[] | string, clamp = false): Box | null {
	for (const s of typeof selectors === 'string' ? [selectors] : selectors) {
		for (const el of document.querySelectorAll(s)) {
			const r = el.getBoundingClientRect();
			if (!r.width || !r.height) continue;
			const region = el.closest('[data-region]')?.getBoundingClientRect();
			if (clamp && region) {
				const cx = Math.min(region.right - 16, Math.max(region.left + 16, r.left + r.width / 2));
				const cy = Math.min(region.bottom - 16, Math.max(region.top + 16, r.top + r.height / 2));
				return { x: cx - r.width / 2, y: cy - r.height / 2, w: r.width, h: r.height };
			}
			if (r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) continue;
			if (
				region &&
				(r.bottom < region.top ||
					r.top > region.bottom ||
					r.right < region.left ||
					r.left > region.right)
			)
				continue;
			return { x: r.left, y: r.top, w: r.width, h: r.height };
		}
	}
	return null;
}
