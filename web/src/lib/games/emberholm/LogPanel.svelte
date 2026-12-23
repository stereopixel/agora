<!-- What happened, newest first. -->
<script lang="ts">
	import type { Event } from '#lib/engine/emberholm.js';

	let { events, text }: { events: Event[]; text: (e: Event) => string | null } = $props();
	const log = $derived(
		events
			.map((e, i) => ({ key: i, text: text(e) }))
			.filter((x) => x.text)
			.reverse()
			.slice(0, 40)
	);
</script>

<h3 class="text-sm font-semibold">What happened</h3>
{#if log.length}
	<ol class="mt-2 space-y-0.5 text-sm">
		{#each log as e (e.key)}
			<li class="rounded-lg px-2 py-1.5 leading-snug odd:bg-surface-2">{e.text}</li>
		{/each}
	</ol>
{:else}
	<p class="mt-1 text-sm text-ink-soft">Nothing yet.</p>
{/if}
