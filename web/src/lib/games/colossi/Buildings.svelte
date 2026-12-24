<!-- What stands in your city, in the room there is (`density.ts`). -->
<script lang="ts">
	import type { CityView } from '#lib/engine/colossi.js';
	import { standing } from './data.js';
	import { densityFor } from './density.js';
	import Slab from './Slab.svelte';
	import Tally from './Tally.svelte';

	interface Props {
		city: CityView;
		/** The roomiest look: a phone never shows paintings. */
		from?: 'pictures' | 'names';
		oncard: (id: number) => void;
	}
	let { city, from = 'pictures', oncard }: Props = $props();
	let w = $state(0);
	let h = $state(0);
	const built = $derived(standing(city));
	const density = $derived(densityFor(built.length, w, h, from));
</script>

<div class="buildings {density}" bind:clientWidth={w} bind:clientHeight={h}>
	{#if density === 'counts'}
		<Tally {city} size={24} />
	{:else}
		{#each built as id (id)}
			<Slab {id} names={density !== 'marks'} pic={density === 'pictures'} onopen={oncard} />
		{:else}
			<p>What you build stands here.</p>
		{/each}
	{/if}
</div>

<style>
	.buildings {
		display: grid;
		min-width: 0;
		min-height: 0;
		flex: 1;
		align-content: start;
		gap: 5px;
	}
	p {
		grid-column: 1 / -1;
		color: var(--ink-soft);
		font-size: 0.875rem;
	}
	.pictures {
		grid-template-columns: repeat(auto-fill, minmax(155px, 1fr));
		grid-auto-rows: 58px;
	}
	.names {
		grid-template-columns: repeat(auto-fill, minmax(113px, 1fr));
		grid-auto-rows: 44px;
	}
	.marks {
		grid-template-columns: repeat(auto-fill, minmax(67px, 1fr));
		grid-auto-rows: 44px;
	}
	.counts {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem 0.8rem;
		font-size: 1.05rem;
	}
</style>
