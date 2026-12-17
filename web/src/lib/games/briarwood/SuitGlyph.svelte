<!--
	A suit's badge: its painted wooden medallion (fox, rabbit, mouse, bird; `suit-<suit>` in the
	art set). Inside the board's SVG give `x`, `y`, `r`; elsewhere give `size` and it draws its own
	<img>. Drawing only.
-->
<script lang="ts">
	import type { Suit } from '#lib/engine/briarwood.js';
	import { ART } from './px.js';

	interface Props {
		suit: Suit;
		x?: number;
		y?: number;
		r?: number;
		/** Standalone: the badge's size in px. */
		size?: number;
		class?: string;
	}
	let { suit, x = 0, y = 0, r = 12, size, class: klass = '' }: Props = $props();
	const href = $derived(ART.href(`suit-${suit}`));
</script>

{#if size}
	<img
		src={href}
		alt=""
		width={size}
		height={size}
		class="inline-block shrink-0 {klass}"
		aria-hidden="true"
		draggable="false"
	/>
{:else}
	<image {href} x={x - r} y={y - r} width={2 * r} height={2 * r} aria-hidden="true" />
{/if}
