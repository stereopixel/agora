<!-- A tile that fits nowhere, held up over the map before it goes back in the box (R4.2). -->
<script lang="ts">
	import TileThumb from './TileThumb.svelte';
	let { tile }: { tile: number } = $props();
</script>

<div class="wrap" aria-hidden="true">
	<div class="sheet"><TileThumb layout={tile} standing size="11rem" /></div>
</div>

<style>
	.wrap {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
	.sheet {
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: var(--ui-radius-panel);
		background: var(--surface);
		box-shadow: var(--ui-panel-shadow);
		padding: 1rem 1.6rem 0.8rem;
		animation: away 2s ease-in-out both;
	}
	@keyframes away {
		from {
			opacity: 0;
			transform: scale(0.7);
		}
		14%,
		78% {
			opacity: 1;
			transform: none;
		}
		to {
			opacity: 0;
			transform: translateY(5rem) scale(0.7);
		}
	}
</style>
