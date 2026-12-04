<!--
	One of Briarwood's pieces on the board: its render once loaded (tinted if it is a player's), and
	until then the drawing given as `children`. Placed by its foot at (x, y).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Sprite from '../../Sprite.svelte';
	import { RENDERS, UNIT } from '../art.js';

	interface Props {
		id: string;
		x: number;
		y: number;
		tint?: string | null;
		scale?: number;
		opacity?: number;
		/** What to draw while there is no render. */
		children?: Snippet;
	}
	let { id, x, y, tint = null, scale = 1, opacity = 1, children }: Props = $props();
	const art = $derived(RENDERS.get(id));
</script>

{#if art}
	<g transform="translate({x} {y})">
		<Sprite
			src={RENDERS.src(id)}
			art={{ ...art, extent: art.extent * UNIT, foot: (art.foot ?? 0) * UNIT }}
			x={0}
			y={0}
			{tint}
			{scale}
			{opacity}
		/>
	</g>
{:else}
	<g transform="translate({x} {y})" {opacity}>{@render children?.()}</g>
{/if}
