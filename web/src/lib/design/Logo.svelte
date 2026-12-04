<!--
	The Agora mark: four seats around a table (ink dots around an accent square), and the
	lowercase wordmark. The mark alone is the favicon.
-->
<script lang="ts">
	interface Props {
		/** Hide the word and show only the mark. */
		markOnly?: boolean;
		class?: string;
	}
	let { markOnly = false, class: klass = '' }: Props = $props();
</script>

<span class="inline-flex items-center gap-[0.35em] {klass}">
	<svg viewBox="0 0 32 32" class="h-[1.15em] w-[1.15em] shrink-0" aria-hidden="true">
		<rect x="9" y="9" width="14" height="14" rx="3.5" fill="var(--accent)" />
		<g fill="currentColor">
			<circle cx="16" cy="3.6" r="3.6" />
			<circle cx="16" cy="28.4" r="3.6" />
			<circle cx="3.6" cy="16" r="3.6" />
			<circle cx="28.4" cy="16" r="3.6" />
		</g>
	</svg>
	{#if markOnly}
		<span class="sr-only">Agora</span>
	{:else}
		<span class="font-semibold tracking-[-0.04em]">agora</span>
	{/if}
</span>
