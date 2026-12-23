<!-- What this browser saw happen, newest first. -->
<script lang="ts">
	let { log }: { log: { id: number; text: string }[] } = $props();
</script>

{#if log.length}
	<ol class="space-y-0.5 text-sm">
		{#each log as e (e.id)}
			<li class="rounded-lg px-2 py-1.5 leading-snug odd:bg-surface-2">{e.text}</li>
		{/each}
	</ol>
{:else}
	<p class="text-sm text-ink-soft">What happens at the table shows up here.</p>
{/if}
