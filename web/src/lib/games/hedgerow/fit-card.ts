/**
 * Sets a card's words smaller until all of them fit its box (`--fit`, a share of their size): a
 * reserve's spaces are as big as the screen allows, and no power may be cut off.
 */
import type { Attachment } from 'svelte/attachments';

const SIZES = [1, 0.95, 0.9, 0.85];

/** `key`: what the card says, so a change measures it again; null leaves it alone. */
export const fitWords =
	(key: string | null): Attachment<HTMLElement> =>
	(card) => {
		if (key === null) return;
		const fit = () => {
			const room = card.parentElement?.clientHeight ?? 0;
			if (!room) return;
			for (const size of SIZES) {
				card.style.setProperty('--fit', String(size));
				const top = card.querySelector<HTMLElement>('.top');
				const foot = card.querySelector<HTMLElement>('.foot');
				if (!top || !foot) return;
				// the plates' own margins and the card's edge
				if (top.offsetHeight + foot.offsetHeight + 12 <= room) return;
			}
		};
		const watch = new ResizeObserver(fit);
		watch.observe(card.parentElement ?? card);
		return () => watch.disconnect();
	};
