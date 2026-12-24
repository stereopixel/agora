<!-- A bird just played, or turned up for a hunt, held up large over the board so everyone can read it.
     When it goes it flies to its place, which is measured as it moves. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { boxOf } from '#lib/design/motion/box.js';
	import BirdCard from './BirdCard.svelte';

	interface Props {
		bird: number;
		/** Where it goes (selectors, the first on screen). */
		to: string[];
		wide: boolean;
		motion: boolean;
		pace: number;
	}
	let props: Props = $props();
	// kept as they were: while it flies off, the table no longer holds a bird up
	const { bird, to, wide, motion, pace } = untrack(() => ({ ...props }));

	const rise = (_: Element) => ({
		duration: motion ? 240 / pace : 0,
		css: (t: number) => `opacity: ${t}; transform: scale(${0.6 + 0.4 * t})`
	});
	function go(el: HTMLElement) {
		return {
			duration: motion ? 750 / pace : 0,
			tick: (t: number) => {
				const goal = boxOf(to);
				const home = el.parentElement!.getBoundingClientRect();
				if (!goal) return;
				const k = 1 - t;
				const ease = k * k * (3 - 2 * k);
				const dx = goal.x + goal.w / 2 - (home.x + home.width / 2);
				const dy = goal.y + goal.h / 2 - (home.y + home.height / 2);
				const small = goal.h / el.offsetHeight;
				el.style.transform = `translate(${dx * ease}px, ${dy * ease}px) scale(${1 + (small - 1) * ease})`;
			}
		};
	}
</script>

<div class="over">
	<div class="held" class:wide in:rise|global out:go|global><BirdCard id={bird} whole /></div>
</div>

<style>
	.over {
		pointer-events: none;
		position: absolute;
		z-index: 6;
		inset: 0;
		display: grid;
		place-items: center;
	}
	.held {
		width: 9.5rem;
		filter: drop-shadow(0 0.6rem 1.2rem rgb(0 0 0 / 0.4));
	}
	.wide {
		width: 13.5rem;
	}
</style>
