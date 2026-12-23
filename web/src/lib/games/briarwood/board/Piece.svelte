<!--
	One of Briarwood's pieces on the board: its pixel sprite (M16) in its seat's colours, feet at
	(x, y), at the board's pixel size. `id` is the piece's board name (`mill`, `warrior-cat`).
-->
<script lang="ts">
	import PixelSprite from '#lib/games/PixelSprite.svelte';
	import { ART } from '../px.js';
	import { pxIdOf } from './px.js';

	let {
		id,
		x,
		y,
		seat,
		opacity = 1
	}: {
		id: string;
		x: number;
		y: number;
		/** Whose piece it is; null only for one nobody owns (a building without its seat has no picture). */
		seat: number | null;
		opacity?: number;
	} = $props();
</script>

<PixelSprite art={ART} id={pxIdOf(id)} {seat} at={{ x, y }} shadow {opacity} />
