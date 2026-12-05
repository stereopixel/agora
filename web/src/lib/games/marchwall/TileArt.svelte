<!--
	One tile as a group in the board's coordinates (a cell is 100 wide): its Blender render for
	this turn, or until that has loaded the same shapes drawn flat.
-->
<script lang="ts">
	import { ART } from './art.js';
	import { tileRender } from './geometry.js';
	import FlatTile from './FlatTile.svelte';

	interface Props {
		layout: number;
		rot?: number;
		/** How far it overlaps its neighbours, in board units: about a screen pixel, so a scaled
		 * board never shows a seam. */
		bleed?: number;
	}
	let { layout, rot = 0, bleed = 0.25 }: Props = $props();
	const id = $derived(tileRender(layout, rot));
</script>

{#if ART.get(id)}
	<image
		href="{ART.src(id)}@192.webp"
		x={-bleed}
		y={-bleed}
		width={100 + 2 * bleed}
		height={100 + 2 * bleed}
		preserveAspectRatio="none"
	/>
{:else}
	<FlatTile {layout} {rot} />
{/if}
