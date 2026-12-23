<!-- Your hand, whole: side by side where there is room, in two rows on a phone. One edge runs round
     it while any card will do; the picked card stands up. -->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import type { Held } from '#lib/engine/colossi.js';
	import BuildingCard from './BuildingCard.svelte';

	interface Props {
		hand: readonly Held[];
		picked: number | null;
		/** Sent: it waits, the others go on. */
		sent: number | null;
		lit: boolean;
		tight?: boolean;
		onpick?: (card: number) => void;
	}
	let { hand, picked, sent, lit, tight = false, onpick }: Props = $props();
</script>

<div class="hand" class:tight data-tut="hand" role="group" aria-label="Your hand">
	{#each hand as h (h.card)}
		{#if h.building !== null}
			<span class="held" data-card={h.card} data-tut="card:{h.building}">
				<BuildingCard
					id={h.building}
					offer={h.offer}
					{tight}
					on={picked === h.card || sent === h.card}
					dim={sent !== null && sent !== h.card}
					onclick={onpick && (() => onpick(h.card))}
				/>
			</span>
		{/if}
	{/each}
	{#if lit && hand.length}<ActMark radius={14} inset={1} long />{/if}
</div>

<style>
	.hand {
		position: relative;
		display: grid;
		height: 100%;
		min-width: 0;
		grid-template-columns: repeat(7, minmax(0, 11.5rem));
		align-items: end;
		gap: 0.4rem;
		padding: 0.45rem;
	}
	.held {
		display: block;
		min-width: 0;
	}
	.tight {
		grid-template-columns: repeat(4, minmax(0, 1fr));
		align-content: start;
		gap: 0.3rem;
		padding: 0.3rem;
	}
	.tight .held {
		--card-window: 1.6rem;
	}
</style>
