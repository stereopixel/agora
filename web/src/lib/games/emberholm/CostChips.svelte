<!-- A cost as chips: one per card (one you lack is an outline), or in a dense row one per kind with its count. -->
<script lang="ts">
	import { countsText, type Counts } from '#lib/engine/emberholm.js';
	import { GOOD_VARS, RESOURCE_ICONS } from './art.js';

	let { cost, dense, have }: { cost: Counts; dense: boolean; have: Counts } = $props();
</script>

<span class="cost-row" class:dense aria-label="costs {countsText(cost)}">
	<!-- a chip per card (one you lack is an outline); in a row, one chip per kind with its count -->
	{#each cost as n, r (r)}
		{#if n && dense}
			<span class="flex items-center text-[0.68rem] font-semibold tabular-nums">
				{#if n > 1}{n}{/if}
				<span class="chip" class:lacking={have[r] < n} style="--c: var({GOOD_VARS[r]})">
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d={RESOURCE_ICONS[r]} /></svg>
				</span>
			</span>
		{:else}
			{#each { length: n } as _, k (k)}
				<span class="chip" class:lacking={k >= have[r]} style="--c: var({GOOD_VARS[r]})">
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d={RESOURCE_ICONS[r]} /></svg>
				</span>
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
		display: grid;
		width: 1rem;
		height: 1rem;
		place-items: center;
		border-radius: 0.25rem;
		background: var(--c);
		box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.25);
	}
	.dense {
		gap: 3px;
	}
	.dense .chip {
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 0.2rem;
	}
	/* a card you don't have yet: an outline in its colour */
	.chip.lacking {
		background: transparent;
		box-shadow: inset 0 0 0 1.5px var(--c);
		opacity: 0.6;
	}
	.chip.lacking svg {
		stroke: var(--c);
	}
	.chip svg {
		width: 72%;
		height: 72%;
		fill: none;
		stroke: white;
		stroke-width: 2.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
