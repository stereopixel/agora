/**
 * Lays a bird out on its card, whatever size a reserve, a hand or a phone leaves for it: the name on
 * one line where it can be, the words small enough to fit (`--fit`, a share of their size), and the
 * painting set (`--art-top`, `--art-side`) so that the whole bird stands between its name and them.
 */
import type { Attachment } from 'svelte/attachments';

const SIZES = [1, 0.95, 0.9, 0.85];
const NAMES = [1, 0.92, 0.85];
/** Where the bird stands in its painting, from the top (art/kit/hedgerow.py, `BIRD`). */
const HEAD = 0.14;
const FEET = 0.64;

/** `key`: what the card says, so a change measures it again. */
export const fitCard =
	(key: string): Attachment<HTMLElement> =>
	(card) => {
		void key;
		const get = (part: string) => card.querySelector<HTMLElement>(part);
		const fit = () => {
			const face = get('.face');
			const [top, name] = [get('.top'), get('.top .name')];
			const room = card.parentElement?.clientHeight ?? 0;
			if (!face || !top || !name || !room) return;
			const set = (k: string, v: string) => card.style.setProperty(k, v);
			const fits = () => {
				const words = (get('.foot')?.offsetHeight ?? 0) + (get('.facts')?.offsetHeight ?? 0);
				return top.offsetTop + top.offsetHeight + words + 10 <= room;
			};
			set('--fit', '1');
			// smaller letters only if they save a line
			const lines = NAMES.map((size) => {
				set('--name-fit', String(size));
				return top.offsetHeight;
			});
			const best = lines.findIndex((h) => h < lines[0]! * 0.8);
			set('--name-fit', String(NAMES[Math.max(0, best)]));
			// its worth and its nest one over the other, or side by side where that is too tall
			fitting: for (const flat of ['column', 'row']) {
				set('--facts', flat);
				for (const size of SIZES) {
					set('--fit', String(size));
					if (fits()) break fitting;
				}
			}
			const under = top.offsetTop + top.offsetHeight;
			const free = face.clientHeight - (get('.foot')?.offsetHeight ?? 0) - under;
			const whole = Math.max(face.clientWidth, face.clientHeight - under);
			const side = Math.max(face.clientWidth * 0.42, Math.min(whole, free / (FEET - HEAD)));
			set('--art-side', `${Math.round(side)}px`);
			set('--art-top', `${Math.round(under - HEAD * side)}px`);
		};
		const watch = new ResizeObserver(fit);
		watch.observe(card.parentElement ?? card);
		return () => watch.disconnect();
	};
