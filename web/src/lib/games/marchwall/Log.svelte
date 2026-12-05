<!-- What has happened at the table, newest first, read from the public events. -->
<script lang="ts">
	import type { Event } from '#lib/engine/marchwall.js';
	import { logLine } from './news.js';

	interface Props {
		events: Event[];
		who: (seat: number) => string;
	}
	let { events, who }: Props = $props();
	const lines = $derived(events.flatMap((e) => logLine(e, { who }) ?? []).reverse());
</script>

{#if lines.length}
	<ol class="space-y-1.5 text-sm text-ink">
		{#each lines as line, i (lines.length - i)}
			<li class="border-b border-line pb-1.5">{line}</li>
		{/each}
	</ol>
{:else}
	<p class="text-sm text-ink-soft">Nothing yet.</p>
{/if}
