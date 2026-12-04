<!--
	A faction's turn as its board prints it: a band for Dawn, Day and Dusk, the steps under each,
	the phase being played marked. `across` sets the three side by side.
-->
<script lang="ts">
	import type { Guide } from '../faction.js';

	let { guide, across = false }: { guide: Guide; across?: boolean } = $props();
</script>

<ol class="turn text-xs" class:across aria-label="The turn">
	{#each guide.phases as p (p.id)}
		{@const now = guide.now === p.id}
		<li class="phase" class:now aria-current={now ? 'step' : undefined}>
			<h4 class="band" style="background: var(--bw-{p.id})">
				{p.name}
				{#if now}<span class="mark">now</span>{/if}
			</h4>
			<ol class="flex flex-col gap-1.5 px-1 py-1.5">
				{#each p.steps as s, i (s.title)}
					<li class="flex gap-1.5">
						{#if p.steps.length > 1}<b class="tabular-nums">{i + 1}.</b>{/if}
						<div class="min-w-0">
							<p><b>{s.title}.</b> {s.text}</p>
							{#if s.actions}
								<ul class="mt-1 flex flex-col gap-1">
									{#each s.actions as a (a.name)}
										<li class="action"><b>{a.name}</b> <span>{a.text}</span></li>
									{/each}
								</ul>
							{/if}
						</div>
					</li>
				{/each}
			</ol>
		</li>
	{/each}
</ol>

<style>
	.turn {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	@container (min-width: 40rem) {
		.turn.across {
			display: grid;
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: 0.6rem;
		}
	}
	.phase {
		border-radius: 0.5rem;
		border: 2px solid transparent;
	}
	.phase.now {
		border-color: var(--accent);
		background: color-mix(in oklab, var(--accent) 12%, transparent);
	}
	.band {
		display: flex;
		align-items: center;
		justify-content: space-between;
		border-radius: 0.35rem;
		padding: 0.15rem 0.55rem;
		color: var(--bw-on-cloth);
		font-size: 0.9rem;
		font-weight: 750;
	}
	.mark {
		border-radius: 999px;
		background: var(--bw-card);
		color: var(--bw-card-ink);
		padding: 0 0.45rem;
		font-size: 0.65rem;
		line-height: 1.1rem;
	}
	.action {
		position: relative;
		padding-left: 0.75rem;
	}
	.action::before {
		content: '';
		position: absolute;
		top: 0.4em;
		left: 0;
		width: 0.35rem;
		height: 0.35rem;
		border-radius: 999px;
		background: currentColor;
	}
</style>
