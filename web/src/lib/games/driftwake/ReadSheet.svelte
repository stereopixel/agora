<!--
	A contract, a ship part or a card, tapped to read all of it: delegates directly to the shared
	transparent `ReadCard` spotlight so every game shares the exact same frameless card inspection
	experience with zero duplicated text below the card.
-->
<script lang="ts">
	import ReadCard from '../ReadCard.svelte';
	import CardFace from './CardFace.svelte';
	import ContractCard from './ContractCard.svelte';
	import ShipPartCard from './ShipPartCard.svelte';
	import { faceName, contract, shipPartDef } from './data.js';

	export type Reading = { shipPart: number } | { face: number } | { contract: number };
	let { reading = $bindable(null) }: { reading: Reading | null } = $props();
	const title = $derived(
		!reading
			? ''
			: 'shipPart' in reading
				? shipPartDef(reading.shipPart).name
				: 'contract' in reading
					? contract(reading.contract).name
					: faceName(reading.face)
	);
</script>

{#if reading}
	{@const r = reading}
	<ReadCard
		bind:open={() => reading !== null, (v) => (reading = v ? reading : null)}
		name={title}
		playable={false}
		wide={'contract' in r}
	>
		{#snippet face()}
			{#if 'shipPart' in r}
				<ShipPartCard id={r.shipPart} full />
			{:else if 'contract' in r}
				<ContractCard id={r.contract} />
			{:else}
				<CardFace face={r.face} />
			{/if}
		{/snippet}
	</ReadCard>
{/if}
