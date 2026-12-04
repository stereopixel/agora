<!-- Allied warriors walking along with the Vagabond (R9.2.9), and how many. -->
<script lang="ts">
	import { FACTION_SHORT } from '../data.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import Choice from '#lib/design/Choice.svelte';

	let { p }: { p: Planner } = $props();
	const chosen = $derived.by(() => {
		const a = p.draft;
		return a && 'allies' in a && a.allies && typeof a.allies === 'object' ? a.allies : null;
	});
	const max = $derived(p.companions.find((c) => c.faction === chosen?.faction)?.count ?? 1);
</script>

<span class="flex flex-wrap items-center justify-center gap-1" role="group" aria-label="Allies">
	<Choice pressed={!chosen} onclick={() => p.bring(null)}>Alone</Choice>
	{#each p.companions as c (c.faction)}
		<Choice pressed={chosen?.faction === c.faction} onclick={() => p.bring(c)}>
			With {FACTION_SHORT[c.faction]}
		</Choice>
	{/each}
	{#if chosen}
		<Choice
			class="w-11"
			label="Fewer allies"
			disabled={chosen.count <= 1}
			onclick={() => p.bring({ ...chosen, count: chosen.count - 1 })}
		>
			−
		</Choice>
		<span class="w-5 text-center tabular-nums">{chosen.count}</span>
		<Choice
			class="w-11"
			label="More allies"
			disabled={chosen.count >= max}
			onclick={() => p.bring({ ...chosen, count: chosen.count + 1 })}
		>
			+
		</Choice>
	{/if}
</span>
