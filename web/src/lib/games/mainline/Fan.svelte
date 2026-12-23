<!-- A few train cards side by side, for the rulebook. -->
<script lang="ts">
	import type { Card } from '#lib/engine/mainline.js';
	import TrainCard from './TrainCard.svelte';
	let { cards }: { cards: Card[] } = $props();
</script>

<div>
	{#each cards as c, i (i)}<span><TrainCard colour={c} /></span>{/each}
</div>

<style>
	div {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.4rem;
	}
	span {
		width: 6.2rem;
	}
</style>
