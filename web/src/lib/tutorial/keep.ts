/**
 * What the tutorial's card must not cover, read off the table (docs/tutorials.md): the places
 * you can act (`act-mark`), what is lit (a choice's spotlight, a story's ring), what a table marks `data-tut-keep`, the trade panel
 * over the board and the bar are hard; your side of the table and the rivals are soft, covered
 * only when nothing better fits. Refit tables mark these already, so no game reports them.
 */
import { HARD, SOFT, type Keep, type Rect } from './place.js';

const HARD_SEL = [
	'.act-mark',
	'.lit-breathe',
	'.spot-lit',
	'[data-stage-dock] > *',
	'[data-region="bar"]',
	'[data-tut-keep]',
	'[data-tut-goals]'
].join(',');
const SOFT_SEL = ['[data-region="me"]', '[data-region="opponents"]'].join(',');

function rectOf(el: Element): Rect | null {
	const r = el.getBoundingClientRect();
	if (r.width < 1 && r.height < 1) return null;
	return { x: r.left, y: r.top, w: r.width, h: r.height };
}

/** The keep rects on screen now, plus the target (hard) itself. */
// under the gap between card and target (place.ts GAP), so a card beside its target never counts as over it
export function keepRects(target: Rect | null, pad = 4): Keep[] {
	const out: Keep[] = [];
	const add = (r: Rect | null, weight: number, p: number) => {
		if (r) out.push({ x: r.x - p, y: r.y - p, w: r.w + p * 2, h: r.h + p * 2, weight });
	};
	add(target, HARD * 4, pad + 2);
	for (const el of document.querySelectorAll(HARD_SEL)) {
		if (el.closest('[data-tut-coach]')) continue;
		add(rectOf(el), HARD, pad);
	}
	for (const el of document.querySelectorAll(SOFT_SEL)) add(rectOf(el), SOFT, 0);
	return out;
}

/** The bar's top edge, from the bottom of the view (0: no bar). */
export function barInset(): number {
	const bar = document.querySelector('[data-region="bar"]');
	if (!bar) return 0;
	const r = bar.getBoundingClientRect();
	return r.height > 0 ? Math.max(0, window.innerHeight - r.top) : 0;
}
