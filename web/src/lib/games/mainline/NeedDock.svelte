<!--
	A route you can't pay for yet: its spaces as cards, those you hold in full and those you lack as
	empty places in the colour they want. The same see-through panel as paying, with nothing to press.
-->
<script lang="ts">
	import MarginDock from '#lib/design/table/MarginDock.svelte';
	import { cardName } from './data.js';
	import type { Need } from './need.js';
	import Shape from './Shape.svelte';
	import { hue } from './symbols.js';
	import TrainCard from './TrainCard.svelte';

	interface Props {
		title: string;
		need: Need;
		/** A grey route: any one colour does. */
		grey: boolean;
		wide: boolean;
		height?: number;
		beside: string;
		onclose: () => void;
	}
	let { title, need, grey, wide, height = $bindable(0), beside, onclose }: Props = $props();
</script>

<MarginDock bind:height label={title} {wide} {beside} {onclose} tut="need">
	{#snippet head()}<b class="title">{title}</b>{/snippet}
	<div class="ground">
		<p class="short">You need <b>{need.short}</b> more</p>
		<ul class:small={!wide}>
			{#each need.spaces as s, i (i)}
				<li>
					{#if s.held}
						<TrainCard tiny colour={s.colour} label="You have: {cardName(s.colour)}" />
					{:else}
						<span
							class="gap"
							role="img"
							aria-label="Missing: {cardName(s.colour)}"
							style:--c={hue(s.colour)}
						>
							<Shape colour={s.colour} disc size={22} />
						</span>
					{/if}
				</li>
			{/each}
		</ul>
		<p class="note">
			{grey ? 'Any one colour does. ' : ''}A locomotive stands in for any card.
		</p>
	</div>
</MarginDock>

<style>
	.title {
		font: 700 1.05rem/1.2 var(--font-brand);
	}
	.ground {
		border-radius: 0.5rem;
		background: var(--surface);
		padding: 0.4rem 0.6rem;
	}
	.ground,
	.ground :global(*) {
		text-shadow: none;
	}
	.short {
		font-size: 1rem;
	}
	.short b {
		color: var(--accent);
	}
	ul {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.4rem;
		margin: 0.5rem 0;
	}
	.small {
		grid-template-columns: repeat(8, minmax(0, 1fr));
		gap: 0.25rem;
		margin: 0.3rem 0;
	}
	.gap {
		display: grid;
		width: 100%;
		aspect-ratio: 3 / 2;
		place-items: center;
		border: 2.5px dashed var(--ink);
		border-radius: 0.6rem;
		background: color-mix(in srgb, var(--c) 45%, var(--surface));
	}
	.note {
		font-size: 0.82rem;
	}
</style>
