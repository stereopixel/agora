<!-- The eight contracts on the Dispatch. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/driftwake.js';
	import ContractCard from '../ContractCard.svelte';
	import type { Reading } from '../ReadSheet.svelte';

	interface Props {
		pub: PublicView;
		/** Board slots that can be tapped now, and the one picked. */
		contracts: Set<number>;
		picked: number | null;
		oncontract?: (slot: number) => void;
		/** Opens a contract that can't be tapped for anything else. */
		onread: (reading: Reading) => void;
	}
	let { pub, contracts, picked, oncontract, onread }: Props = $props();
	const run = $derived(pub.run);
	const running = $derived(run?.slot ?? pub.negotiating);
</script>

<section aria-label="Contracts on the Dispatch" data-tut="dispatch">
	<ul class="contracts grid gap-2">
		{#each pub.board as id, slot (slot)}
			<li class="contract-cell min-w-0" data-tut="contract-{slot}">
				{#if id !== null}
					<ContractCard
						{id}
						active={contracts.has(slot)}
						selected={picked === slot}
						marked={running === slot}
						left={running === slot && run ? run.left : null}
						reads={!(contracts.has(slot) && oncontract)}
						onclick={contracts.has(slot) && oncontract
							? () => oncontract(slot)
							: () => onread({ contract: id })}
					/>
				{:else}
					<div class="empty aspect-[3/2] w-full rounded-xl"></div>
				{/if}
			</li>
		{/each}
	</ul>
</section>

<style>
	.contracts {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.empty {
		border: 1.5px dashed var(--dw-line);
		background: rgb(10 16 28 / 0.25);
	}
	@container board (min-width: 28rem) {
		.contracts {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
</style>
