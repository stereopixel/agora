<!-- A contract, a ship part or a card, tapped to read all of it. -->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import CardFace from './CardFace.svelte';
	import ContractCard from './ContractCard.svelte';
	import ShipPartCard from './ShipPartCard.svelte';
	import { KIND_TEXT, crewOf, faceName, contract, kindOf, shipPartDef } from './data.js';
	import { contractHelp, shipPartHelp } from './explain.js';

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
	<Sheet bind:open={() => reading !== null, (v) => (reading = v ? reading : null)} {title}>
		{#if 'shipPart' in reading}
			<div class="mx-auto w-full max-w-xs"><ShipPartCard id={reading.shipPart} full /></div>
			<p class="mt-3 text-sm">{shipPartHelp(reading.shipPart)}</p>
		{:else if 'contract' in reading}
			<div class="mx-auto aspect-[3/2] w-full max-w-xs"><ContractCard id={reading.contract} /></div>
			<p class="mt-3 text-sm">{contractHelp(reading.contract)}</p>
		{:else}
			<div class="mx-auto w-44">
				<div class="aspect-[2/3]"><CardFace face={reading.face} /></div>
			</div>
			{@const crew = crewOf(reading.face)}
			{@const kind = kindOf(reading.face)}
			<p class="mt-3 text-sm">
				{crew ? `${crew.role}. ${crew.text}` : kind ? KIND_TEXT[kind] : ''}
			</p>
		{/if}
	</Sheet>
{/if}
