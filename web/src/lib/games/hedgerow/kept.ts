/** The birds you keep in the setup go from the board to your hand: a card leaves one and arrives in the other. */
import { cubicInOut } from 'svelte/easing';
import { prefersReducedMotion } from 'svelte/motion';
import { crossfade, fade } from 'svelte/transition';

export const [leave, arrive] = crossfade({
	duration: () => (prefersReducedMotion.current ? 0 : 650),
	easing: cubicInOut,
	// one you leave behind, or draw later, only fades
	fallback: (node) => fade(node, { duration: prefersReducedMotion.current ? 0 : 150 })
});
