<!--
	A named area of your side of the table (your cards, your actions, your faction's board): a
	panel with a small heading whose tooltip says what lives there. For the column placement, where
	there is height to spare.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Tip from '../Tip.svelte';

	interface Props {
		title: string;
		/** What this area is for, on hover or tap of the heading. */
		help: string;
		/** A count or state beside the heading ("3 / 5"). */
		note?: string | null;
		children: Snippet;
	}
	let { title, help, note = null, children }: Props = $props();
</script>

<section class="zone" aria-label={title}>
	<header>
		<Tip text={help}>
			<span class="title">{title}<span class="ask" aria-hidden="true">?</span></span>
		</Tip>
		{#if note}<span class="note">{note}</span>{/if}
	</header>
	{@render children()}
</section>

<style>
	.zone {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.35rem;
		border-radius: var(--plate-radius, 0.9rem);
		border: var(--plate-frame, 1px solid var(--line));
		background: var(--plate-fill, var(--surface));
		color: var(--on-plate, var(--ink));
		padding: 0.35rem 0.45rem 0.5rem;
	}
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		border-bottom: 1px solid var(--plate-line, var(--line));
		padding: 0 0.15rem 0.15rem;
	}
	.title {
		display: inline-flex;
		min-height: 2rem;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.72rem;
		font-weight: 750;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.ask {
		display: grid;
		width: 1rem;
		height: 1rem;
		place-items: center;
		border-radius: 999px;
		border: 1px solid var(--plate-line, var(--line-strong));
		color: var(--on-plate-soft, var(--ink-soft));
		font-size: 0.65rem;
		letter-spacing: 0;
	}
	.note {
		font-size: 0.75rem;
		color: var(--on-plate-soft, var(--ink-soft));
		font-variant-numeric: tabular-nums;
	}
</style>
