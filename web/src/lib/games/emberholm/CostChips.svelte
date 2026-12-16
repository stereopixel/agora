<!--
	A cost as the resources' painted round pictures, ringed in their colour: one per card (one you
	lack is faded, its ring dashed), or in a dense row one per kind with its count.
-->
<script lang="ts">
	import { countsText, type Counts } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import { GOOD_VARS } from './art.js';
	import { paint } from './paint.js';

	let { cost, dense, have }: { cost: Counts; dense: boolean; have: Counts } = $props();
	const art = useArt('emberholm');
</script>

{#snippet chip(r: number, lacking: boolean)}
	<span class="chip" class:lacking style="--c: var({GOOD_VARS[r]})">
		<img src={paint.res(art(), r)} alt="" draggable="false" />
	</span>
{/snippet}

<span class="cost-row" class:dense aria-label="costs {countsText(cost)}">
	{#each cost as n, r (r)}
		{#if n && dense}
			<span class="flex items-center gap-px text-[0.68rem] font-semibold tabular-nums">
				{#if n > 1}{n}{/if}
				{@render chip(r, have[r] < n)}
			</span>
		{:else}
			{#each { length: n } as _, k (k)}
				{@render chip(r, k >= have[r])}
			{/each}
		{/if}
	{/each}
</span>

<style>
	.cost-row {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.chip {
		display: block;
		width: 1.3rem;
		height: 1.3rem;
		flex: none;
		overflow: hidden;
		border-radius: 50%;
		box-shadow: 0 0 0 1.5px var(--c);
	}
	.dense {
		gap: 4px;
	}
	.dense .chip {
		width: 0.95rem;
		height: 0.95rem;
	}
	.chip img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	/* a card you don't have yet: faded, its ring dashed */
	.chip.lacking {
		box-shadow: none;
		outline: 1.5px dashed var(--c);
		outline-offset: -1px;
	}
	.chip.lacking img {
		opacity: 0.4;
		filter: grayscale(0.8);
	}
</style>
