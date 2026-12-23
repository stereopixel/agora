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

<div
	class="hand"
	class:tight
	class:few={hand.length < 5}
	style:--n={Math.max(hand.length, 1)}
	data-tut="hand"
	role="group"
	aria-label="Your hand"
>
	{#each hand as h (h.card)}
		{#if h.building !== null}
			<span class="held" data-card={h.card} data-tut="card:{h.building}">
				<BuildingCard
					id={h.building}
					offer={h.offer}
					tight={tight && hand.length > 3}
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
		width: min(100%, calc(var(--n) * 12.4rem + 0.5rem));
		height: 100%;
		min-width: 0;
		margin-inline: auto;
		grid-template-columns: repeat(var(--n), minmax(0, 12rem));
		grid-auto-rows: minmax(0, 1fr);
		justify-content: center;
		gap: 0.4rem;
		padding: 0.45rem;
	}
	.held {
		display: block;
		height: 100%;
		min-width: 0;
	}
	.tight:not(.few) {
		width: 100%;
	}
	.tight {
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.3rem;
		padding: 0.3rem;
	}
	.tight.few {
		grid-template-columns: repeat(var(--n), minmax(0, 11rem));
	}
	.tight .held {
		--card-window: 1.6rem;
	}
	/* a low window: the words come first */
	@media (max-height: 780px) {
		.held {
			--card-window: 1.5rem;
		}
	}
</style>
