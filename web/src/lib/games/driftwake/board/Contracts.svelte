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

<section aria-label="Contracts on the Dispatch">
	<ul class="contracts grid gap-2">
		{#each pub.board as id, slot (slot)}
			<li class="contract-cell min-w-0">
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
					<div class="empty h-full rounded-lg"></div>
				{/if}
			</li>
		{/each}
	</ul>
</section>

<style>
	.contracts {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.contract-cell {
		height: clamp(5.75rem, 14.5cqh, 11rem);
	}
	@container board (min-width: 28rem) {
		.contracts {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	/* narrow cards (a phone's two columns, four in a narrow board): the kind makes way */
	@container board (max-width: 39.99rem) {
		.contract-cell :global(.contract) {
			gap: 0.1rem;
			padding-block: 0.3rem;
		}
		.contract-cell :global(.contract .kind) {
			display: none;
		}
	}
	@container board (min-width: 28rem) and (max-width: 39.99rem) {
		.contract-cell {
			height: 5.75rem;
		}
		.contract-cell :global(.contract) {
			padding-inline: 0.35rem;
		}
		.contract-cell :global(.contract .chip) {
			padding-inline: 0.2rem;
		}
	}
	@container board (max-width: 27.99rem) {
		.contract-cell {
			height: 4.9rem;
		}
	}
</style>
