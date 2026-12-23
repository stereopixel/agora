/**
 * How something shown big over the board goes away: it shrinks into the place that keeps it (the
 * dice into the sea's corner, a city's new level into its player's card), so the eye follows it there.
 */
import { boxOf } from '#lib/design/motion/box.js';

export function leaveTo(el: HTMLElement, o: { to: string[]; at: number; ms: number }) {
	const t = setTimeout(() => {
		const a = el.getBoundingClientRect();
		const b = boxOf(o.to);
		const x = b ? b.x + b.w / 2 - (a.x + a.width / 2) : 0;
		const y = b ? b.y + b.h / 2 - (a.y + a.height / 2) : 0;
		el.animate(
			[
				{ transform: 'none', opacity: 1 },
				{ opacity: 1, offset: 0.7 },
				{ transform: `translate(${x}px, ${y}px) scale(0.22)`, opacity: b ? 0.6 : 0 }
			],
			{ duration: o.ms, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' }
		);
	}, o.at);
	return { destroy: () => clearTimeout(t) };
}
