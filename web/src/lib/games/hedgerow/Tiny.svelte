<!-- A reserve as a small map: three rows of five places, and the food in store beside it. -->
<script lang="ts">
	import type { PlayerView } from '#lib/engine/hedgerow.js';
	import { FOODS, HABITATS } from '#lib/engine/hedgerow.js';
	import Sign from './Sign.svelte';
	import { hue } from './symbols.js';

	let { player }: { player: PlayerView } = $props();
</script>

<span class="tiny">
	<span class="map" aria-hidden="true">
		{#each HABITATS as h, i (h)}
			{#each { length: 5 }, col (col)}
				<i class:full={!!player.rows[i][col]} style:--h={hue(h)}></i>
			{/each}
		{/each}
	</span>
	<span class="store num">
		{#each FOODS as f, i (f)}
			{#if player.food[i]}<span>{player.food[i]}<Sign of={f} named /></span>{/if}
		{:else}{/each}
	</span>
</span>

<style>
	.tiny {
		display: flex;
		min-height: 1.6rem;
		align-items: center;
		gap: 0.6rem;
	}
	.map {
		display: grid;
		flex: none;
		grid-template-columns: repeat(5, 0.7rem);
		gap: 2px;
	}
	i {
		height: 0.42rem;
		border: 1px solid var(--h);
		border-radius: 1.5px;
	}
	.full {
		background: var(--h);
	}
	.store {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.4rem;
		font-size: 0.8125rem;
		font-weight: 700;
	}
</style>
