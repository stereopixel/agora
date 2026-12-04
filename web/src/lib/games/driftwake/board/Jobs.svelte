<!-- The eight jobs on the Board. -->
<script lang="ts">
	import type { PublicView } from '#lib/engine/driftwake.js';
	import JobCard from '../JobCard.svelte';
	import type { Reading } from '../ReadSheet.svelte';

	interface Props {
		pub: PublicView;
		/** Board slots that can be tapped now, and the one picked. */
		jobs: Set<number>;
		picked: number | null;
		onjob?: (slot: number) => void;
		/** Opens a job that can't be tapped for anything else. */
		onread: (reading: Reading) => void;
	}
	let { pub, jobs, picked, onjob, onread }: Props = $props();
	const run = $derived(pub.run);
	const running = $derived(run?.slot ?? pub.negotiating);
</script>

<section aria-label="Jobs on the Board">
	<ul class="jobs grid gap-2">
		{#each pub.board as id, slot (slot)}
			<li class="job-cell min-w-0">
				{#if id !== null}
					<JobCard
						{id}
						active={jobs.has(slot)}
						selected={picked === slot}
						marked={running === slot}
						left={running === slot && run ? run.left : null}
						reads={!(jobs.has(slot) && onjob)}
						onclick={jobs.has(slot) && onjob ? () => onjob(slot) : () => onread({ job: id })}
					/>
				{:else}
					<div class="empty h-full rounded-lg"></div>
				{/if}
			</li>
		{/each}
	</ul>
</section>

<style>
	.jobs {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.job-cell {
		height: clamp(5.75rem, 14.5cqh, 11rem);
	}
	@container board (min-width: 28rem) {
		.jobs {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}
	/* narrow cards (a phone's two columns, four in a narrow board): the kind makes way */
	@container board (max-width: 39.99rem) {
		.job-cell :global(.job) {
			gap: 0.1rem;
			padding-block: 0.3rem;
		}
		.job-cell :global(.job .kind) {
			display: none;
		}
	}
	@container board (min-width: 28rem) and (max-width: 39.99rem) {
		.job-cell {
			height: 5.75rem;
		}
		.job-cell :global(.job) {
			padding-inline: 0.35rem;
		}
		.job-cell :global(.job .chip) {
			padding-inline: 0.2rem;
		}
	}
	@container board (max-width: 27.99rem) {
		.job-cell {
			height: 4.9rem;
		}
	}
</style>
