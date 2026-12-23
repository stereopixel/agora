<!-- Conflicts after an age: each pair of neighbours with their strength, then what it brings each. One
     of yours stands large on the border it is fought over; the others' are a short list. -->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import { leftOf } from './data.js';
	import Mark from './Mark.svelte';
	import { signed, type Clash } from './story.js';

	interface Props {
		clashes: readonly Clash[];
		me: number;
		seats: number;
		who: (seat: number) => string;
		wide: boolean;
	}
	let { clashes, me, seats, who, wide }: Props = $props();
	/** Which border: yours with your left neighbour, your right, or none of yours. */
	const at = $derived.by(() => {
		const [c] = clashes;
		if (clashes.length !== 1 || !c.seats.includes(me)) return 'middle';
		return c.seats[0] === me && c.seats[1] === leftOf(me, seats) ? 'left' : 'right';
	});
</script>

{#snippet side(c: Clash, i: 0 | 1)}
	<span
		class="side"
		class:won={c.arms[i] > c.arms[1 - i]}
		style:--seat={seatVar(c.seats[i])}
		style:--on-seat={seatVar(c.seats[i], 'on')}
	>
		<b class="who">{who(c.seats[i])}</b>
		<Mark of="strength" size={at === 'middle' ? 20 : 30} n={c.arms[i]} />
		<b class="got" class:bad={c.points[i] < 0}>{c.points[i] ? signed(c.points[i]) : '0'}</b>
	</span>
{/snippet}

<div class="clashes {at}" class:wide data-clash {@attach paced}>
	<div class="pop-sheet sheet">
		{#each clashes as c, k (c.seats.join())}
			<!-- as they sit: the neighbour on your left stands on the left -->
			{@const flip = c.seats[0] === me && at === 'left'}
			<div class="pair" style:--d="{k * 160}ms">
				{@render side(c, flip ? 1 : 0)}
				<Mark of="war" size={at === 'middle' ? 18 : 28} label="against" />
				{@render side(c, flip ? 0 : 1)}
			</div>
		{/each}
	</div>
</div>

<style>
	.clashes {
		position: absolute;
		z-index: 6;
		inset: 0;
		display: grid;
		place-items: center;
		pointer-events: none;
	}
	/* on the border between the two cities */
	.wide.left .sheet {
		justify-self: start;
		margin-left: calc(100% * 11 / 46);
		transform: translateX(-50%);
	}
	.wide.right .sheet {
		justify-self: end;
		margin-right: calc(100% * 11 / 46);
		transform: translateX(50%);
	}
	.sheet {
		display: grid;
		gap: 0.5rem;
		padding: 0.7rem 0.9rem;
	}
	.pair {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 0.6rem;
		animation: up 260ms ease-out var(--d) backwards;
	}
	.side {
		display: grid;
		justify-items: center;
		gap: 0.3rem;
		min-width: 6rem;
		font-size: 1.5rem;
	}
	.who {
		max-width: 8rem;
		overflow: hidden;
		border-radius: 99px;
		background: var(--seat);
		padding: 0.15rem 0.6rem;
		color: var(--on-seat);
		font-size: 0.875rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.got {
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding: 0.1rem 0.6rem;
		font: 800 1.3rem/1.2 var(--font-brand);
		animation: up 260ms ease-out 650ms backwards;
	}
	.won .got {
		background: var(--good);
		color: var(--good-soft);
	}
	.got.bad {
		background: var(--danger);
		color: var(--danger-ink);
	}
	.middle .side {
		display: flex;
		min-width: 0;
		align-items: center;
		justify-content: flex-end;
		font-size: 1.05rem;
	}
	.middle .side:last-child {
		flex-direction: row-reverse;
	}
	.middle .got {
		min-width: 2.4rem;
		text-align: center;
		font-size: 1rem;
	}
	@keyframes up {
		from {
			opacity: 0;
			transform: translateY(0.5rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.pair,
		.got {
			animation: none;
		}
	}
</style>
