<!--
	One tile as a group in the board's coordinates (a cell is 100 wide): its pixel art for this turn
	(`px.ts`). It is seen in 3/4 view: the ground square sits on the cell and what stands on it
	(walls, houses, the priory) rises over the tile to the north. The two are separate sprites, so a
	board draws every ground, then the lines between tiles, then what stands, north to south.
-->
<script lang="ts">
	import { boardPx } from '../pixel.js';
	import { tileRender } from './geometry.js';
	import { ART, UNIT } from './px.js';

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
	const board = boardPx();
	const id = $derived(tileRender(layout, rot));
	const ground = $derived(ART.get(id));
	const up = $derived(ART.get(`${id}-up`));
	/** Stretched by the bleed on every side, keeping the art's proportions. */
	const k = $derived((100 + 2 * bleed) / 100);
	const crisp = $derived(board?.().crisp === false ? '' : 'pixelated');
</script>

{#if ground && layer !== 'up'}
	<image
		href={ART.href(id)}
		x={-bleed}
		y={-bleed}
		width={ground.w * UNIT * k}
		height={ground.h * UNIT * k}
		class={crisp}
	/>
{/if}
{#if up && layer !== 'ground'}
	<image
		href={ART.href(`${id}-up`)}
		x={-bleed}
		y={100 + bleed - up.h * UNIT * k}
		width={up.w * UNIT * k}
		height={up.h * UNIT * k}
		class={crisp}
	/>
{/if}
