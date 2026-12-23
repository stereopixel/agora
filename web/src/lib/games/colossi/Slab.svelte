<!-- A building standing in a city: a slab in its family's colour with what it gives, and its name
     where there is room. A tap shows its card. -->
<script lang="ts">
	import { useArt } from '#lib/skins/art.js';
	import { building, lastingOf } from './data.js';
	import Effects from './Effects.svelte';
	import Mark from './Mark.svelte';
	import { paint } from './paint.js';
	import { cardLabel } from './words.js';

	interface Props {
		id: number;
		names?: boolean;
		/** Its painting beside it, where there is room (your own city). */
		pic?: boolean;
		onopen: (id: number) => void;
	}
	let { id, names = true, pic = false, onopen }: Props = $props();
	const art = useArt('colossi');
	const b = $derived(building(id));
	const lasting = $derived(lastingOf(b.effects));
</script>

<button
	class="slab"
	class:pic
	style:--f="var(--co-{b.family})"
	data-building={id}
	aria-label={cardLabel(id)}
	title={b.name}
	onclick={() => onopen(id)}
>
	{#if pic}<img src={paint.building(id, art())} alt="" draggable="false" />{/if}
	<span class="gives">
		{#if pic || !lasting.length}<Mark of={b.family} size={16} label="" />{/if}
		<Effects effects={lasting} size={16} />
	</span>
	{#if names}<span class="name">{b.name}</span>{/if}
</button>

<style>
	.slab {
		display: flex;
		min-width: 0;
		height: 100%;
		overflow: hidden;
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
	.pic {
		position: relative;
		padding-left: 3.4rem;
	}
	img {
		position: absolute;
		inset: 0 auto 0 0;
		width: 3rem;
		height: 100%;
		border-radius: 0.45rem 0 0 0.45rem;
		object-fit: cover;
	}
	.gives {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.8125rem;
		white-space: nowrap;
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
