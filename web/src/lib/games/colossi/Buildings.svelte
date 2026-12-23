<!-- What stands in a city besides its goods, in the room there is (`density.ts`). -->
<script lang="ts">
	import type { CityView, Family } from '#lib/engine/colossi.js';
	import { building, FAMILIES, standing } from './data.js';
	import { densityFor } from './density.js';
	import Mark from './Mark.svelte';
	import Slab from './Slab.svelte';

	interface Props {
		city: CityView;
		/** The roomiest look: a neighbour's never shows paintings. */
		from?: 'pictures' | 'names';
		oncard: (id: number) => void;
	}
	let { city, from = 'pictures', oncard }: Props = $props();
	let w = $state(0);
	let h = $state(0);
	const built = $derived(standing(city));
	const density = $derived(densityFor(built.length, w, h, from));
	const count = (f: Family) => built.filter((id) => building(id).family === f).length;
	const counts = $derived(FAMILIES.map((f) => [f, count(f)] as const).filter(([, n]) => n));
</script>

<div class="buildings {density}" bind:clientWidth={w} bind:clientHeight={h}>
	{#if density === 'counts'}
		{#each counts as [f, n] (f)}<Mark of={f} size={24} {n} />{/each}
	{:else}
		{#each built as id (id)}
			<Slab {id} names={density !== 'marks'} pic={density === 'pictures'} onopen={oncard} />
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
