<!--
	On a bird as a score counts it: the points it gives in its player's colour, or for a study or a
	survey how many that makes, on paper. At the card's foot, clear of its name and its head.
-->
<script lang="ts" module>
	export interface Counting {
		/** By `spotKey`. */
		of: ReadonlyMap<string, string>;
		tally: boolean;
		seat: number;
	}
</script>

<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';

	let { counting, at, tiny = false }: { counting: Counting; at: string; tiny?: boolean } = $props();
	const text = $derived(counting.of.get(at));
</script>

{#if text}
	<b
		class="counted num"
		class:tally={counting.tally}
		class:tiny
		style:--seat={seatVar(counting.seat, 'tag')}
		style:--on-seat={seatVar(counting.seat, 'on')}
		data-counted
	>
		{text}
	</b>
{/if}

<style>
	.counted {
		position: absolute;
		z-index: 2;
		bottom: 0.3rem;
		left: 50%;
		min-width: 2.8rem;
		translate: -50% 0;
		border: 2px solid var(--hg-paper);
		border-radius: 0.6rem;
		background: var(--seat);
		padding: 0.1rem 0.5rem;
		color: var(--on-seat);
		font: 800 1.35rem/1.15 var(--font-brand);
		text-align: center;
		pointer-events: none;
		animation: land 260ms cubic-bezier(0.3, 0.7, 0.3, 1.5);
	}
	.tally {
		border-color: var(--hg-ink);
		background: var(--hg-paper);
		color: var(--hg-ink);
	}
	.tiny {
		bottom: 0.1rem;
		min-width: 2rem;
		border-width: 1.5px;
		border-radius: 0.4rem;
		padding: 0 0.25rem;
		font-size: 1rem;
	}
	@keyframes land {
		from {
			opacity: 0;
			transform: scale(1.25);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.counted {
			animation: none;
		}
	}
</style>
