<!-- What a turn always offers. Answers to what is asked are in the prompt bar. -->
<script lang="ts">
	import ActionBar from '#lib/design/ActionBar.svelte';
	import Zone from '#lib/design/table/Zone.svelte';
	import type { Planner } from '../turn/planner.svelte.js';
	import { ACTIONS_ZONE } from '../zones.js';

	let { plan, side }: { plan: Planner; side: boolean } = $props();
</script>

{#snippet costView(c: unknown)}<span class="text-xs tabular-nums">{c}</span>{/snippet}

{#if side}
	<Zone {...ACTIONS_ZONE}>
		<ActionBar items={plan.tiles} {costView} label="What you can do" grid dense />
	</Zone>
{:else}
	<ActionBar items={plan.tiles} {costView} label="What you can do" dense />
{/if}
