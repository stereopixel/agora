<!--
	An example in a rulebook: a labelled box, set apart from the rules, with an optional picture
	from the game beside the words.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** "Example" unless it says more: "Example: a tie". */
		title?: string;
		art?: Snippet;
		children: Snippet;
	}
	let { title = 'Example', art, children }: Props = $props();
</script>

<aside class="example-box" class:with-art={!!art}>
	{#if art}<div class="art" aria-hidden="true">{@render art()}</div>{/if}
	<div class="words">
		<p class="rb-tag">{title}</p>
		{@render children()}
	</div>
</aside>

<style>
	.example-box {
		display: grid;
		gap: 0.75em;
		margin-top: 0.9em;
		border: 2px solid var(--rule);
		border-left: 6px solid var(--accent);
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0.8em 1em;
		font-size: 0.94em;
	}
	.with-art {
		grid-template-columns: auto minmax(0, 1fr);
		align-items: start;
	}
	.art {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4em;
		max-width: 9rem;
	}
	.rb-tag {
		margin-bottom: 0.2em;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink);
	}
	.words :global(p + p) {
		margin-top: 0.5em;
	}
	@container rb (max-width: 26rem) {
		.with-art {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
