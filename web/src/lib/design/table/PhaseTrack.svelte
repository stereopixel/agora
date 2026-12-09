<!--
	Where a turn is (M16 table standard): its phases as tabs (done ✓, now lit, next plain), then
	the current phase's numbered steps, and under the step being played its parts ("Recruit ✓ ·
	Move · Battle · Build"). The same data drives the turn bar under the board and the Play face of
	a faction card, so what the bar says matches the card. Sits on a plate: its own ink.
-->
<script lang="ts" module>
	export type TrackState = 'done' | 'now' | undefined;
	export interface TrackStep {
		label: string;
		state?: TrackState;
		/** The parts of this step (an Edict's columns), shown while it is the step being played. */
		parts?: { label: string; state?: TrackState }[];
	}
	export interface TrackPhase {
		label: string;
		state?: TrackState;
		steps?: TrackStep[];
	}
</script>

<script lang="ts">
	interface Props {
		phases: TrackPhase[];
		/** `bar`: one row, for the turn bar. `tabs`: the phases alone. */
		variant?: 'bar' | 'tabs';
		class?: string;
	}
	let { phases, variant = 'bar', class: klass = '' }: Props = $props();
	const current = $derived(phases.find((p) => p.state === 'now'));
	const steps = $derived(variant === 'bar' ? (current?.steps ?? []) : []);
</script>

<div class="track {klass}">
	<ol class="phases" aria-label="Phases of the turn">
		{#each phases as p (p.label)}
			<li class={p.state ?? ''} aria-current={p.state === 'now' ? 'step' : undefined}>
				{p.label}{#if p.state === 'done'}<span aria-hidden="true">{' ✓'}</span><span
						class="sr-only"
					>
						(done)
					</span>{/if}
			</li>
		{/each}
	</ol>
	{#if steps.length}
		<ol class="steps" aria-label="{current?.label} steps">
			{#each steps as s, i (s.label)}
				<li class={s.state ?? ''} aria-current={s.state === 'now' ? 'step' : undefined}>
					<span class="n">{i + 1}</span>
					<span>{s.label}</span>{#if s.state === 'done'}<span aria-hidden="true">✓</span><span
							class="sr-only"
						>
							(done)
						</span>{/if}
					{#if s.state === 'now' && s.parts?.length}
						<span class="parts">
							{#each s.parts as part (part.label)}
								<span class={part.state ?? ''}>
									{part.label}{#if part.state === 'done'}<span aria-hidden="true">{' ✓'}</span>{/if}
								</span>
							{/each}
						</span>
					{/if}
				</li>
			{/each}
		</ol>
	{/if}
</div>

<style>
	.track {
		display: flex;
		min-width: 0;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem 0.9rem;
		color: var(--on-plate-soft);
		font-size: 0.8125rem;
		line-height: 1.2;
	}
	.phases {
		display: flex;
		gap: 0.3rem;
	}
	.phases li {
		border: 1px solid var(--plate-line);
		border-radius: 4px;
		background: var(--plate-sunk);
		padding: 0.2rem 0.55rem;
		font-weight: 600;
		color: var(--on-plate-soft);
	}
	.phases li.done {
		color: var(--on-plate-good);
	}
	.phases li.now {
		border-color: var(--on-plate-hot);
		background: var(--on-plate-hot);
		color: var(--plate);
	}
	.steps {
		display: flex;
		min-width: 0;
		flex-wrap: inherit;
		align-items: center;
		gap: 0.3rem 0.8rem;
	}
	.steps li {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}
	.steps .n {
		display: inline-grid;
		width: 1.15rem;
		height: 1.15rem;
		place-items: center;
		border-radius: 999px;
		background: var(--plate-sunk);
		font-size: 0.72rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.steps li.done {
		color: var(--on-plate-good);
	}
	.steps li.now {
		color: var(--on-plate);
		font-weight: 700;
	}
	.steps li.now .n {
		background: var(--on-plate-hot);
		color: var(--plate);
	}
	.parts {
		display: inline-flex;
		flex-wrap: inherit;
		gap: 0.15rem 0.5rem;
		margin-left: 0.35rem;
		border-left: 1px solid var(--plate-line);
		padding-left: 0.55rem;
		font-weight: 500;
		color: var(--on-plate-soft);
	}
	.parts .done {
		color: var(--on-plate-good);
	}
	/* a narrow bar (phones, a small board): only the step being played, and its part */
	@container (max-width: 40rem) {
		.steps li:not(.now),
		.parts span:not(.now) {
			display: none;
		}
	}
	/* a phone: only the phase being played, so its step fits beside it */
	@container (max-width: 26rem) {
		.phases li:not(.now) {
			display: none;
		}
	}
	.parts .now {
		color: var(--on-plate-hot);
		font-weight: 750;
	}
</style>
