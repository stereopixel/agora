<!--
	One tile as a group in the board's coordinates (a cell is 100 wide): painted WebP composed from
	the art kit by `art/kit/compose_marchwall.py` (`<art root>/tiles/`, the shown skin's). The ground square sits
	on the cell; what stands on it (walls, houses, trees) is a second layer that rises half a tile
	over the tile to the north and a little past its west side, where wall tops lean. The two are
	separate, so a board draws every ground, then the lines between tiles, then what stands, north
	to south. `hd` asks for the 2x files, for when the board is zoomed in: the 1x picture stays
	until the 2x one is decoded (`design/decoded.svelte.ts`), so the swap never paints blank, and
	once decoded the 2x picture stays at every zoom, so zooming back out keeps it sharp.
-->
<script lang="ts">
	import { decoded, want } from '#lib/design/decoded.svelte.js';
	import { tileRender } from './geometry.js';
	import { tileHref } from './px.js';
	import { useArt } from '#lib/skins/art.js';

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
	const art = useArt('marchwall');
	/** Stretched by the bleed on every side, keeping the art's proportions. */
	const k = $derived((100 + 2 * bleed) / 100);
	/** How far the up layer reaches past the tile's west, east and south sides, for the towers on
	 * its corners (`UP_LEFT`, `UP_RIGHT`, `UP_BOTTOM` in the composer); north it reaches 50. */
	const OVER = 7;

	/** The file for one layer: the 2x one once it has been decoded, else the 1x one. */
	function href(up: boolean) {
		const big = tileHref(art(), id, up, true);
		return decoded(big) ? big : tileHref(art(), id, up, false);
	}
	$effect(() => {
		if (!hd) return;
		if (layer !== 'up') want(tileHref(art(), id, false, true));
		if (layer !== 'ground') want(tileHref(art(), id, true, true));
	});
</script>

{#if layer !== 'up'}
	<image href={href(false)} x={-bleed} y={-bleed} width={100 * k} height={100 * k} />
{/if}
{#if layer !== 'ground'}
	<image href={href(true)} x={-OVER} y="-50" width={100 + 2 * OVER} height={150 + OVER} />
{/if}
