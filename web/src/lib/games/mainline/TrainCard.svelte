<!-- A train card: its painting in its colour, its name and its shape on the plate. Fills its box (3 : 2). -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import GameCard from '#lib/design/GameCard.svelte';
	import type { Card } from '#lib/engine/mainline.js';
	import { useArt } from '#lib/skins/art.js';
	import { cardName } from './data.js';
	import { paint } from './paint.js';
	import Shape from './Shape.svelte';
	import { hue } from './symbols.js';

	interface Props {
		colour: Card;
		stat?: Snippet;
		on?: boolean;
		lit?: boolean;
		dim?: boolean;
		label?: string;
		/** Too small for words: the picture with its shape. */
		tiny?: boolean;
		onclick?: () => void;
	}
	let { colour, stat, on, lit, dim, label, tiny = false, onclick }: Props = $props();
	const art = useArt('mainline');
	const name = $derived(cardName(colour).replace(/^./, (c) => c.toUpperCase()));
</script>

{#snippet shape()}<Shape {colour} disc />{/snippet}

<div class="train-card">
	<GameCard
		fill
		art={paint.card(colour, art())}
		pos="50% 60%"
		name={tiny ? undefined : name}
		lead={tiny || !colour ? undefined : shape}
		tone={hue(colour)}
		{stat}
		{on}
		{lit}
		{dim}
		label={label ?? name}
		{onclick}
	>
		{#if tiny}<span class="corner"><Shape {colour} disc size={18} /></span>{/if}
	</GameCard>
</div>

<style>
	.corner {
		position: absolute;
		top: 0.15rem;
		left: 0.15rem;
	}
	.train-card {
		width: 100%;
		aspect-ratio: 3 / 2;
		--card-rim: 2px;
		--card-window: 0px;
	}
	.train-card :global(.name) {
		font-size: clamp(0.68rem, 8.4cqw, 1.1rem);
	}
</style>
