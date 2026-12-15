<!--
	The canvas a table's effects play on, taking no taps and read by no screen reader (every effect
	is decoration; the beat card and the log say what happened). One per table, mounted once; the
	table plays effects through the `FxPlayer` it passes in.

	Fixed over the whole table by default. `contained` fills its parent instead: a table puts it in
	its `Stage`'s `fx` slot, so effects are clipped to the board and pass under the cards and the
	turn bar floating over it.
-->
<script lang="ts">
	import type { FxPlayer } from './fx.svelte.js';

	let { player, contained = false }: { player: FxPlayer; contained?: boolean } = $props();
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

<canvas class="fx-layer" class:contained bind:this={canvas} aria-hidden="true"></canvas>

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
	.fx-layer.contained {
		position: absolute;
		width: 100%;
		height: 100%;
		z-index: auto;
	}
</style>
