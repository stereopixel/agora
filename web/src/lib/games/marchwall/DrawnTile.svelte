<!--
	The tile drawn this turn, left of the turn bar for everyone to see, framed in the colour of
	whoever drew it, with how many tiles are left to draw. Yours turns when tapped.
-->
<script lang="ts">
	import TileArt from './TileArt.svelte';

	interface Props {
		layout: number | null;
		rot: number;
		/** Who drew it: its frame's colour. */
		seat?: number | null;
		/** Turns it; null when it isn't yours to turn. */
		onturn: (() => void) | null;
		/** Tiles left in the draw pile. */
		left: number | null;
	}
	let { layout, rot, seat = null, onturn, left }: Props = $props();
</script>

<button
	class="drawn plate"
	data-drawn
	data-tut="drawn-tile"
	class:yours={onturn}
	style:--edge={seat === null ? 'var(--plate-line)' : `var(--seat-${seat % 8})`}
	disabled={!onturn}
	onclick={() => onturn?.()}
	aria-label="{onturn
		? 'Turn your tile'
		: layout === null
			? 'No tile drawn'
			: 'The tile drawn'}{left === null ? '' : `. ${left} ${left === 1 ? 'tile' : 'tiles'} left`}"
>
	{#if layout !== null}
		<svg viewBox="0 -34 100 134" aria-hidden="true"><TileArt {layout} {rot} /></svg>
		{#if onturn}
			<span class="turn" aria-hidden="true">⟳</span>
		{/if}
	{/if}
	{#if left !== null}
		<span class="left" data-tut="tiles-left" aria-hidden="true">
			<b class="num">{left}</b> left
		</span>
	{/if}
</button>

<style>
	.drawn {
		position: relative;
		flex: none;
		width: 6.5rem;
		height: 6.5rem;
		padding: 0.3rem;
		box-shadow:
			inset 0 0 0 3px var(--edge),
			var(--plate-shadow);
	}
	.drawn.yours {
		cursor: pointer;
		box-shadow:
			inset 0 0 0 3px var(--on-plate-hot),
			var(--plate-shadow);
	}
	svg {
		display: block;
		width: 100%;
		height: 100%;
	}
	.turn {
		position: absolute;
		right: -0.4rem;
		top: -0.4rem;
		display: grid;
		width: 1.9rem;
		height: 1.9rem;
		place-items: center;
		border: 2px solid var(--plate-edge);
		border-radius: 999px;
		background: var(--on-plate-hot);
		color: var(--plate);
		font-weight: 800;
	}
	.left {
		position: absolute;
		left: 50%;
		bottom: -0.55rem;
		translate: -50% 0;
		padding: 0.05rem 0.45rem;
		border: 2px solid var(--plate-edge);
		border-radius: 999px;
		background: var(--plate);
		color: var(--on-plate);
		font-size: 0.8rem;
		font-weight: 600;
		white-space: nowrap;
	}
	.left b {
		font-size: 0.95rem;
	}
	@media (max-width: 639px) {
		.drawn {
			width: 4.75rem;
			height: 4.75rem;
		}
	}
</style>
