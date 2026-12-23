<!--
	Something to buy, as a card laid on its side: its painting, its name and what it does in full,
	its points and its price. Lit when you can pay for it now; a tap on one you can't says why.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { useBlockedFeedback } from '#lib/design/blocked.svelte.js';
	import Amount from '../Amount.svelte';

	interface Props {
		/** Names it for the story, the tutorial and the planner (`staff:server`). */
		id: string;
		tut?: string;
		art: string;
		name: string;
		/** Points it is worth. */
		vp?: number;
		/** Null: free. */
		cost: number | null;
		pay: 'thaler' | 'beer';
		/** Why you can't have it now; null: you can. */
		why: string | null;
		on: boolean;
		onclick: () => void;
		/** What it does in full, when the row says it in brief. */
		hint?: string;
		/** Half a row wide: a narrower painting, its points on the second line. */
		slim?: boolean;
		children: Snippet;
	}
	let {
		id,
		tut,
		art,
		name,
		vp = 0,
		cost,
		pay,
		why,
		on,
		onclick,
		hint,
		slim = false,
		children
	}: Props = $props();
	const feedback = useBlockedFeedback(2200);
	function tap() {
		if (why) return feedback.tell(id, why);
		feedback.clear();
		onclick();
	}
</script>

<button
	type="button"
	class="row"
	class:ready={!why}
	class:on
	class:slim
	title={hint}
	data-shop={id}
	data-tut={tut}
	aria-pressed={on}
	aria-disabled={why ? 'true' : undefined}
	onclick={tap}
>
	<span class="art"><img src={art} alt="" /></span>
	<span class="words">
		<span class="name">
			{name}{#if vp && !slim}<Amount of="point" n={vp} size={14} />{/if}
		</span>
		<small>
			{#if vp && slim}<Amount of="point" n={vp} size={13} />{/if}{@render children()}
		</small>
	</span>
	{#if cost === null}<b class="text-sm">Free</b>{:else}<Amount of={pay} n={cost} size={20} />{/if}
	{#if feedback.told?.id === id}<span class="told" role="status">{feedback.told.text}</span>{/if}
</button>

<style>
	.row {
		position: relative;
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0 0.5rem 0 0;
		text-align: left;
	}
	.row.ready {
		border: 2px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
		box-shadow: 2px 2px 0 var(--shadow-ink);
	}
	.row.on {
		border-color: var(--ink);
		background: var(--accent);
		color: var(--accent-ink);
		box-shadow: none;
	}
	.row.on small {
		color: inherit;
	}
	.slim {
		gap: 0.4rem;
		padding-right: 0.35rem;
	}
	.slim .art {
		width: 2rem;
	}
	/* the painting fills the row's height, whatever its own */
	.art {
		position: relative;
		width: 3rem;
		flex: none;
		align-self: stretch;
	}
	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 18%;
	}
	.words {
		display: grid;
		min-width: 0;
		flex: 1;
		line-height: 1.15;
	}
	.name {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.86rem;
		font-weight: 700;
	}
	small {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.1rem 0.35rem;
		color: var(--ink-soft);
		font-size: 0.74rem;
	}
	.told {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		background: var(--ink);
		padding: 0 0.5rem;
		color: var(--surface);
		font-size: 0.78rem;
		font-weight: 600;
		text-align: center;
	}
</style>
