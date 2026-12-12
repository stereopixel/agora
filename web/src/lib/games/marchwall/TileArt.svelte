<!--
	One tile as a group in the board's coordinates (a cell is 100 wide): high-DPI WebP textures
	baked from our composable SVG art (`/art/marchwall/svg/tiles/`). It is seen in 3/4 view: the
	ground square sits on the cell and what stands on it (walls, houses, the priory, trees) rises
	over the tile to the north. The two are separate layers, so a board draws every ground, then the
	lines between tiles, then what stands, north to south.
-->
<script lang="ts">
	import { tileRender } from './geometry.js';

	interface Props {
		layout: number;
		rot?: number;
		/** The ground, what stands on it, or both (a tile on its own). */
		layer?: 'ground' | 'up' | 'both';
		/** How far it overlaps its neighbours, in board units: about a screen pixel, so a scaled
		 * board never shows a seam. */
		bleed?: number;
	}
	let { layout, rot = 0, layer = 'both', bleed = 0.25 }: Props = $props();
	const id = $derived(tileRender(layout, rot));
	/** Stretched by the bleed on every side, keeping the art's proportions. */
	const k = $derived((100 + 2 * bleed) / 100);
</script>

{#if layer !== 'up'}
	<image
		href="/art/marchwall/svg/tiles/{id}.webp"
		x={-bleed}
		y={-bleed}
		width={100 * k}
		height={100 * k}
	/>
{/if}
{#if layer !== 'ground'}
	<image href="/art/marchwall/svg/tiles/{id}-up.webp" x="0" y="-50" width="100" height="150" />
{/if}
