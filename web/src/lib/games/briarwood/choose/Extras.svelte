<!-- Further choices about the move in hand, under its description. -->
<script lang="ts">
	import { targetOf } from '../plan.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import { questPoints } from '../turn/walk.js';
	import AidPicks from './AidPicks.svelte';
	import AllyPicks from './AllyPicks.svelte';
	import Choice from '#lib/design/Choice.svelte';
	import Sharing from './Sharing.svelte';

	let { p, name }: { p: Planner; name: (seat: number) => string } = $props();
</script>

{#if p.itemMode === 'damage' && p.allyOptions.length > 1}
	<span class="flex flex-wrap justify-center gap-1" role="group" aria-label="Hits your allies take">
		{#each p.allyOptions as n (n)}
			<Choice pressed={p.allyHits === n} onclick={() => ((p.allyHits = n), (p.itemPicks = []))}>
				Allies take {n}
			</Choice>
		{/each}
	</span>
{:else if p.offers.length}
	<span class="flex flex-wrap justify-center gap-1">
		{#each p.offers as o, i (i)}
			<Choice disabled={p.busy} onclick={() => (p.draft = o.action)}>{o.label}</Choice>
		{/each}
	</span>
{:else if !p.draft && p.share}
	<Sharing share={p.share} busy={p.busy} />
{:else if p.draft}
	{@const draft = p.draft}
	{#if p.share}<Sharing share={p.share} busy={p.busy} />{/if}
	{#if p.targetChoices.length}
		<span class="flex flex-wrap justify-center gap-1" role="group" aria-label="Against whom">
			{#each p.targetChoices as c (c.seat)}
				<Choice pressed={targetOf(draft) === c.seat} onclick={() => (p.draft = c.action)}>
					{name(c.seat)}
				</Choice>
			{/each}
		</span>
	{/if}
	{#if draft.type === 'aid'}
		<AidPicks {p} aid={draft} {name} />
	{/if}
	{#if draft.type === 'quest' && p.pub}
		<Choice disabled={p.busy} onclick={() => (p.draft = { ...draft, draw: !draft.draw })}>
			{draft.draw ? `Score ${questPoints(p.pub, draft.card)} instead` : 'Draw 2 instead'}
		</Choice>
	{/if}
	{#if p.companions.length}
		<AllyPicks {p} />
	{/if}
{/if}
