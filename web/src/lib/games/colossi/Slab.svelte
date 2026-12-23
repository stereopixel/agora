<!-- A building standing in a city: a slab in its family's colour with what it gives, and its name
     where there is room. A tap shows its card. -->
<script lang="ts">
	import { building } from './data.js';
	import Effects from './Effects.svelte';
	import Mark from './Mark.svelte';
	import { cardLabel } from './words.js';

	interface Props {
		id: number;
		names?: boolean;
		onopen: (id: number) => void;
	}
	let { id, names = true, onopen }: Props = $props();
	const b = $derived(building(id));
</script>

<button
	class="slab {names ? '' : 'bare'}"
	style:--f="var(--co-{b.family})"
	data-building={id}
	aria-label={cardLabel(id)}
	title={b.name}
	onclick={() => onopen(id)}
>
	<span class="gives">
		<Mark of={b.family} size={15} label="" /><Effects effects={b.effects} size={17} />
	</span>
	{#if names}<span class="name">{b.name}</span>{/if}
</button>

<style>
	.slab {
		display: flex;
		min-width: 0;
		min-height: 2.75rem;
		flex-direction: column;
		justify-content: center;
		gap: 0.1rem;
		border-radius: 0.45rem;
		background: var(--f);
		padding: 0.2rem 0.4rem;
		color: var(--co-on);
		text-align: left;
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--co-on) 28%, transparent);
	}
	.gives {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.875rem;
	}
	.name {
		overflow-wrap: anywhere;
		font-size: 0.75rem;
		font-weight: 650;
		line-height: 1.1;
	}
	.slab:hover {
		filter: brightness(1.1);
	}
	.slab:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
</style>
