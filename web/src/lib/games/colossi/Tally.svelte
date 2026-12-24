<!-- How many buildings of each kind stand in a city: guilds and learning count them. `all`: the kinds
     it has none of too, faint. -->
<script lang="ts">
	import type { CityView } from '#lib/engine/colossi.js';
	import { FAMILY_NAMES, tally } from './data.js';
	import Mark from './Mark.svelte';

	let { city, all = false, size = 16 }: { city: CityView; all?: boolean; size?: number } = $props();
	const counts = $derived(tally(city).filter(([, n]) => all || n));
</script>

<span class="tally">
	{#each counts as [f, n] (f)}
		<span class:none={!n}><Mark of={f} {size} {n} label="{FAMILY_NAMES[f]}: {n}" /></span>
	{/each}
</span>

<style>
	.tally {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.15rem 0.3rem;
	}
	.none {
		opacity: 0.4;
	}
</style>
