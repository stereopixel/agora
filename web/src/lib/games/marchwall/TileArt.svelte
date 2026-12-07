<!--
	One tile as a group in the board's coordinates (a cell is 100 wide): its Blender render for
	this turn, or until that has loaded the same shapes drawn flat. The render is seen from the south,
	tilted, so what stands on the tile shows its front: the ground square sits at the bottom of the
	image, stretched to a square, and the rest rises above the tile. Draw tiles north to south, so a
	tile's height covers the one before it.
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
	const art = $derived(ART.get(id));
	/** The image's height as a multiple of its width, once the ground is square. */
	const rise = $derived(art?.frame && art.ground ? art.frame / art.ground : 1);
	const w = $derived(100 + 2 * bleed);
</script>

{#if art}
	<image
		href="{ART.src(id)}@{Math.max(...art.sizes)}.webp"
		x={-bleed}
		y={100 + bleed - w * rise}
		width={w}
		height={w * rise}
		preserveAspectRatio="none"
	/>
{:else}
	<FlatTile {layout} {rot} />
{/if}
