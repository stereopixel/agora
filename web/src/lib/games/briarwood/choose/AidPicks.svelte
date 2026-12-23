<!-- The Vagabond's aid: whom, with which item, and what to take in return. -->
<script lang="ts">
	import type { ActionOf } from '#lib/engine/briarwood.js';
	import { ITEM_NAME } from '../data.js';
	import { aidChoices, changeAid, type AidPart } from '../plan.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import Choice from '#lib/design/Choice.svelte';

	let { p, aid, name }: { p: Planner; aid: ActionOf<'aid'>; name: (seat: number) => string } =
		$props();
	const targets = $derived(aidChoices(p.legal, aid, 'target'));
	const gives = $derived(aidChoices(p.legal, aid, 'item'));
	const takes = $derived(aidChoices(p.legal, aid, 'take'));
</script>

{#snippet choice(part: AidPart, value: number | string | null, label: string)}
	<Choice
		tut="aid-{part}:{value}"
		pressed={aid[part] === value}
		onclick={() => (p.draft = changeAid(p.legal, aid, part, value))}
	>
		{label}
	</Choice>
{/snippet}

{#if targets.length > 1}
	<span class="flex gap-1" role="group" aria-label="Whom to aid">
		{#each targets as s (s)}{@render choice('target', s, name(s))}{/each}
	</span>
{/if}
{#if gives.length > 1}
	<span class="flex flex-wrap gap-1" role="group" aria-label="Item to exhaust">
		{#each gives as i (i)}{@render choice('item', i, `Use ${ITEM_NAME[p.items[i]?.item]}`)}{/each}
	</span>
{/if}
{#if takes.length > 1}
	<span class="flex flex-wrap gap-1" role="group" aria-label="Item to take">
		{#each takes as it (it)}
			{@render choice('take', it, it ? `Take ${ITEM_NAME[it]}` : 'Take nothing')}
		{/each}
	</span>
{/if}
