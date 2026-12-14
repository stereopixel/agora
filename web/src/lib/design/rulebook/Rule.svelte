<!--
	One rule of a rulebook: a numbered heading (the Rulebook numbers and lists it), an optional
	one-line lead, the text, and the game's own art beside it on wide pages (above it on phones).
	It renders a bare `section`, so it sits directly in a HowToPlay's `.rules` block.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		/** One line under the heading: what this rule is for. */
		lead?: string;
		/** A picture from the game (pieces, a card, a tile): decorative, the text says it all. */
		art?: Snippet;
		/** Words under the picture. */
		caption?: string;
		children: Snippet;
	}
	let { title, lead, art, caption, children }: Props = $props();
</script>

<section class:with-art={!!art}>
	<h3>{title}</h3>
	{#if lead}<p class="lead">{lead}</p>{/if}
	<div class="rule-body">
		{#if art}
			<figure class="art">
				<div class="frame" aria-hidden="true">{@render art()}</div>
				{#if caption}<figcaption>{caption}</figcaption>{/if}
			</figure>
		{/if}
		<div class="text">{@render children()}</div>
	</div>
</section>

<style>
	.lead {
		margin: -0.2em 0 0.7em;
		font-size: 1.05em;
		color: var(--ink-soft);
	}
	.rule-body {
		display: grid;
		gap: 0.9em;
	}
	.text {
		min-width: 0;
	}
	/* phones: the picture as wide as it needs, at the start; wide pages: a column of its own */
	.art {
		display: grid;
		justify-items: start;
		gap: 0.35em;
	}
	.frame {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.5em;
		width: fit-content;
		max-width: 100%;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--surface-2);
		padding: 0.75em;
	}
	figcaption {
		font-size: 0.8125rem;
		color: var(--ink-soft);
		text-align: center;
	}
	@container rb (min-width: 38rem) {
		.with-art .rule-body {
			grid-template-columns: minmax(0, 1fr) 13rem;
			align-items: start;
		}
		.art {
			grid-column: 2;
			grid-row: 1;
			justify-items: center;
		}
		.frame {
			width: 100%;
		}
	}
</style>
