<!-- Your side of the table on a wide screen, in one panel: your food, your birds and your secret field
     studies, each under a small heading, with no gaps between. -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		food?: Snippet;
		hand: Snippet;
		studies?: Snippet;
		/** Birds in hand. */
		birds: number;
		many: boolean;
	}
	let { food, hand, studies, birds, many }: Props = $props();
</script>

<div class="side">
	{#if food}
		<h3>Food supply</h3>
		{@render food()}
	{/if}
	<h3>Your birds <span class="num">{birds}</span></h3>
	<div class="grow">{@render hand()}</div>
	{#if studies}
		<h3>Field {many ? 'studies' : 'study'} <span>secret</span></h3>
		{@render studies()}
	{/if}
</div>

<style>
	.side {
		display: flex;
		min-height: 0;
		height: 100%;
		flex-direction: column;
		gap: 0.3rem;
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: var(--ui-radius-panel);
		background: var(--surface);
		padding: 0.4rem 0.55rem 0.55rem;
		box-shadow: var(--ui-panel-shadow);
	}
	h3 {
		display: flex;
		flex: none;
		align-items: baseline;
		justify-content: space-between;
		font: 800 0.95rem/1.25 var(--font-brand);
	}
	h3 span {
		color: var(--ink-soft);
		font: 650 0.8125rem/1 var(--font-sans);
	}
	h3:not(:first-child) {
		margin-top: 0.1rem;
		border-top: 1px solid var(--line);
		padding-top: 0.3rem;
	}
	.grow {
		min-height: 0;
		flex: 1;
	}
</style>
