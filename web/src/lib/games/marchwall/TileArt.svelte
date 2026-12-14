<!--
	One tile as a group in the board's coordinates (a cell is 100 wide): painted WebP composed from
	the art kit by `art/kit/compose_marchwall.py` (`/art/marchwall/tiles/`). The ground square sits
	on the cell; what stands on it (walls, houses, trees) is a second layer that rises half a tile
	over the tile to the north and a little past its west side, where wall tops lean. The two are
	separate, so a board draws every ground, then the lines between tiles, then what stands, north
	to south. `hd` picks the 2x files, for when the board is zoomed in.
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
		hd?: boolean;
	}
	let { layout, rot = 0, layer = 'both', bleed = 0.25, hd = false }: Props = $props();
	const id = $derived(tileRender(layout, rot));
	const size = $derived(hd ? '@2x' : '');
	/** Stretched by the bleed on every side, keeping the art's proportions. */
	const k = $derived((100 + 2 * bleed) / 100);
	/** How far the up layer reaches past the tile's west, east and south sides, for the towers on
	 * its corners (`UP_LEFT`, `UP_RIGHT`, `UP_BOTTOM` in the composer); north it reaches 50. */
	const OVER = 7;
</script>

{#if layer !== 'up'}
	<image
		href="/art/marchwall/tiles/{id}{size}.webp"
		x={-bleed}
		y={-bleed}
		width={100 * k}
		height={100 * k}
	/>
{/if}
{#if layer !== 'ground'}
	<image
		href="/art/marchwall/tiles/{id}-up{size}.webp"
		x={-OVER}
		y="-50"
		width={100 + 2 * OVER}
		height={150 + OVER}
	/>
{/if}
