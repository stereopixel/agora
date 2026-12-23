<!--
	The Dispatch: the contracts to pick from. While you must pick one, a single edge runs round them
	all: any of them will do.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/driftwake.js';
	import ContractCard from '../ContractCard.svelte';
	import type { Planner } from '../turn/planner.svelte.js';

	let { pub, plan }: { pub: PublicView; plan: Planner } = $props();
	const slots = $derived(pub.board.map((_, slot) => ({ kind: 'contract', slot }) as const));
	const choosing = $derived(
		slots.some((s) => plan.canTap(s)) && !slots.some((s) => plan.isPicked(s))
	);
</script>

<ul class="contracts" class:choosing data-tut="dispatch">
	{#each pub.board as id, slot (slot)}
		{@const s = { kind: 'contract', slot } as const}
		<li data-slot={slot} data-tut="contract-{slot}">
			{#if id !== null}
				<ContractCard
					{id}
					on={plan.isPicked(s)}
					onclick={plan.canTap(s) ? () => plan.tap(s) : undefined}
				/>
			{/if}
		</li>
	{/each}
</ul>

<style>
	.contracts {
		display: grid;
		/* room for the edge round them all */
		min-height: calc(100% - 12px);
		margin: 6px;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		grid-auto-rows: minmax(10.5rem, 1fr);
		gap: 0.6rem;
	}
	.choosing {
		border-radius: 0.6rem;
		outline: 3px solid var(--accent);
		outline-offset: 3px;
	}
	@container scene (max-width: 44rem) {
		.contracts {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
