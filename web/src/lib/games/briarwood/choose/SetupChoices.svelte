<!-- Picking a faction, or the Vagabond's character. -->
<script lang="ts">
	import { CHARACTER, FACTION_BLURB, FACTION_SHORT, ITEM_NAME } from '../data.js';
	import ItemGlyph from '../ItemGlyph.svelte';
	import { ofType } from '../plan.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import Choice from '#lib/design/Choice.svelte';

	let { p }: { p: Planner } = $props();
</script>

<span class="flex flex-wrap justify-center gap-1">
	{#if p.setup?.type === 'pick'}
		{#each ofType(p.legal, 'pick') as a (a.faction)}
			<Choice
				disabled={p.busy}
				tut="pick:{a.faction}"
				title={FACTION_BLURB[a.faction]}
				pressed={p.draft?.type === 'pick' && p.draft.faction === a.faction}
				onclick={() => (p.draft = a)}
			>
				{FACTION_SHORT[a.faction]}
			</Choice>
		{/each}
	{:else}
		{#each ofType(p.legal, 'character') as a (a.character)}
			{@const c = CHARACTER[a.character]}
			<Choice
				class="flex items-center gap-1.5 px-3"
				disabled={p.busy}
				tut="char:{a.character}"
				title="{c.special}: {c.text}"
				pressed={p.draft?.type === 'character' && p.draft.character === a.character}
				onclick={() => (p.draft = a)}
			>
				{c.name}
				<span class="flex gap-0.5 text-ink-soft">
					{#each c.items as it, i (i)}
						<span role="img" aria-label={ITEM_NAME[it]}><ItemGlyph item={it} size={14} /></span>
					{/each}
				</span>
			</Choice>
		{/each}
	{/if}
</span>
