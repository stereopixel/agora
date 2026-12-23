<!-- Somebody's whole city, opened from their card: their monument, their figures and every building
     that stands there, whole. -->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import YourColour from '#lib/design/table/YourColour.svelte';
	import type { CityView } from '#lib/engine/colossi.js';
	import BuildingCard from './BuildingCard.svelte';
	import { FAMILIES, building, monument } from './data.js';
	import Figures from './Figures.svelte';
	import MonumentView from './MonumentView.svelte';

	interface Props {
		seat: number | null;
		city: CityView | null;
		name: string;
		onclose: () => void;
	}
	let { seat, city, name, onclose }: Props = $props();
	const built = $derived(
		[...(city?.built ?? [])].sort(
			(a, b) => FAMILIES.indexOf(building(a).family) - FAMILIES.indexOf(building(b).family)
		)
	);
</script>

<Sheet open={seat !== null} title="{name} · {city ? monument(city).name : ''}" size="xl" {onclose}>
	{#if seat !== null && city}
		<div class="city">
			<div class="side">
				<span class="top"><YourColour {seat} /><Figures {city} /></span>
				<div class="mon"><MonumentView {city} {seat} size={20} /></div>
			</div>
			<div class="cards">
				{#each built as id (id)}<BuildingCard {id} />{:else}<p>Nothing built yet.</p>{/each}
			</div>
		</div>
	{/if}
</Sheet>

<style>
	.city {
		display: grid;
		grid-template-columns: 15rem minmax(0, 1fr);
		gap: 1rem;
	}
	.side {
		display: grid;
		align-content: start;
		gap: 0.6rem;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.mon {
		display: grid;
		width: min(100%, 17rem);
		margin-inline: auto;
		aspect-ratio: 3 / 4;
	}
	.cards {
		display: grid;
		align-content: start;
		grid-template-columns: repeat(auto-fill, minmax(8.6rem, 1fr));
		gap: 0.6rem;
	}
	@media (max-width: 640px) {
		.city {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
