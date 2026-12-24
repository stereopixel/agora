<!-- One of a few cards to take: two studies drawn, or the birds turned up for everyone. Over the
     middle of the board, which waits behind. -->
<script lang="ts">
	import type { StudyView } from '#lib/engine/hedgerow.js';
	import BirdCard from './BirdCard.svelte';
	import StudyCard from './StudyCard.svelte';

	interface Props {
		birds: readonly { card: number; bird: number }[];
		studies: readonly StudyView[];
		lit: ReadonlySet<number>;
		onpick: (card: number) => void;
	}
	let { birds, studies, lit, onpick }: Props = $props();
	const tap = (card: number) => (lit.has(card) ? () => onpick(card) : undefined);
</script>

<div class="choose" data-tut="choose">
	{#each birds as b (b.card)}
		<div><BirdCard id={b.bird} whole lit={lit.has(b.card)} onclick={tap(b.card)} /></div>
	{/each}
	{#each studies as s (s.card)}
		<div><StudyCard of={s} whole lit={lit.has(s.card)} onclick={tap(s.card)} /></div>
	{/each}
</div>

<style>
	.choose {
		pointer-events: auto;
		position: absolute;
		inset: 0;
		display: flex;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.8rem;
		background: color-mix(in srgb, var(--hg-table) 72%, transparent);
		padding: 0.6rem;
	}
	.choose > div {
		width: min(13rem, 29%);
	}
</style>
