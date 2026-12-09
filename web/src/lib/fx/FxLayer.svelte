<!--
	The canvas a table's effects play on: fixed over the whole table, taking no taps and read by no
	screen reader (every effect is decoration; the beat card and the log say what happened).
	One per table, mounted once; the table plays effects through the `FxPlayer` it passes in.
-->
<script lang="ts">
	import type { FxPlayer } from './fx.svelte.js';

	let { player }: { player: FxPlayer } = $props();
	let canvas = $state<HTMLCanvasElement | null>(null);

	$effect(() => {
		player.attach(canvas);
		const hide = () => document.hidden && player.clear();
		document.addEventListener('visibilitychange', hide);
		return () => {
			document.removeEventListener('visibilitychange', hide);
			player.attach(null);
		};
	});
</script>

<canvas class="fx-layer" bind:this={canvas} aria-hidden="true"></canvas>

<style>
	.fx-layer {
		position: fixed;
		inset: 0;
		width: 100vw;
		height: 100vh;
		pointer-events: none;
		/* over the board and the mats, under the beat card and every dialog */
		z-index: 15;
		image-rendering: pixelated;
	}
</style>
