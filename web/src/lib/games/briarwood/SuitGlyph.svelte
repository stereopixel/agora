<!--
	A suit's badge: a disc in the suit's colour with its picture (fox, rabbit, mouse, bird).
	Inside the board's SVG give `x`, `y`, `r`; elsewhere give `size` and it draws its own <svg>.
-->
<script lang="ts" module>
	import type { Suit } from '#lib/engine/briarwood.js';
	/** Suit pictures on a 24 grid, drawn white on the suit colour. */
	export const SUIT_ART: Record<Suit, string> = {
		// A fox's head: pointed ears, a narrow snout, two eyes.
		fox: 'M4 5l4.5 4h7L20 5v8c0 4-3.5 7-8 8-4.5-1-8-4-8-8zM9.5 13h0M14.5 13h0',
		// A rabbit: two long ears over a round head.
		rabbit:
			'M8.5 10V4a1.5 1.5 0 0 1 3 0v6M12.5 10V4a1.5 1.5 0 0 1 3 0v6M6 15a6 6 0 1 0 12 0 6 6 0 1 0-12 0',
		// A mouse: round ears, a pointed snout.
		mouse:
			'M4.5 9a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M14.5 9a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M7.5 11h9c1 0 1.5 1 1 2.5-1 4-3 7.5-5.5 7.5S6.5 17.5 6.5 13.5C6.5 12 7 11 7.5 11z',
		// A perched songbird, filled: body, tail to the right, a beak to the left.
		bird: 'M3 13.5c0-3 2.5-5.5 6-5.5h2l-1-3.5 4 2.5c2.5.5 4 2.5 4 4.5 0 3.5-3.5 6-8 6-2.5 0-7-1-7-4z'
	};
</script>

<script lang="ts">
	interface Props {
		suit: Suit;
		x?: number;
		y?: number;
		r?: number;
		/** Standalone: the badge's size in px. */
		size?: number;
	}
	let { suit, x = 0, y = 0, r = 12, size }: Props = $props();
</script>

{#snippet badge(cx: number, cy: number, rr: number)}
	<circle {cx} {cy} r={rr} fill="var(--bw-{suit})" stroke="white" stroke-width={rr * 0.16} />
	<path
		d={SUIT_ART[suit]}
		transform="translate({cx - rr * 0.62} {cy - rr * 0.62}) scale({(rr * 1.24) / 24})"
		fill={suit === 'bird' ? 'white' : 'none'}
		stroke="white"
		stroke-width={2.2}
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
{/snippet}

{#if size}
	<svg
		width={size}
		height={size}
		viewBox="0 0 24 24"
		aria-hidden="true"
		class="inline-block shrink-0"
	>
		{@render badge(12, 12, 11)}
	</svg>
{:else}
	{@render badge(x, y, r)}
{/if}
