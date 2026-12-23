<!-- One group of settings: its icon and name on the rule, its rows below. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon, { type IconName } from '../Icon.svelte';

	let { title, icon, children }: { title: string; icon: IconName; children: Snippet } = $props();
	const id = $props.id();
</script>

<section aria-labelledby={id}>
	<h3 {id}><Icon name={icon} size={16} />{title}</h3>
	<div class="rows">{@render children()}</div>
</section>

<style>
	section {
		border: var(--ui-w) solid var(--ui-line);
		border-radius: var(--ui-radius-panel);
		background: var(--surface);
		overflow: hidden;
	}
	h3 {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.4rem 0.875rem;
		border-bottom: var(--ui-w) solid var(--ui-line);
		background: var(--sunken);
		font-family: var(--font-brand);
		font-size: 1rem;
		font-weight: 800;
	}
	.rows {
		padding: 0.25rem 0.875rem;
	}
	.rows > :global(* + *) {
		border-top: 1px solid var(--line);
		border-radius: 0;
	}
</style>
