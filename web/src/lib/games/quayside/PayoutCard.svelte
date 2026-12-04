<!--
	A year's income, over the middle of the town (`YearBeats.payout`): "Year 4 income", then a row
	per seat, most paid first, each amount counting up beside the seat's biggest business. A
	`BeatCard`: decoration, the income table in the panel is the record. Under reduced motion it
	shows the amounts at once.
-->
<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import BeatCard from '#lib/design/table/BeatCard.svelte';
	import { marksShort } from '#lib/engine/quayside.js';
	import { PAYOUT_MS, type YearBeats } from './beats.svelte.js';

	interface Props {
		payout: YearBeats['payout'];
		me: number;
		name: (seat: number) => string;
	}
	let { payout, me, name }: Props = $props();
	const still = new MediaQuery('(prefers-reduced-motion: reduce)');

	/** 0 → 1 as the amounts count up (1 at once under reduced motion). */
	let k = $state(1);
	$effect(() => {
		if (!payout) return;
		if (still.current) return void (k = 1);
		k = 0;
		const start = performance.now();
		let raf = 0;
		const tick = (now: number) => {
			k = Math.min(1, (now - start) / 900);
			if (k < 1) raf = requestAnimationFrame(tick);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	const rows = $derived(
		payout
			? payout.beat.paid
					.map((paid, seat) => ({ seat, paid, best: payout.beat.best[seat] }))
					.sort((a, b) => b.paid - a.paid || a.seat - b.seat)
			: []
	);
	const top = $derived(rows[0]?.paid ?? 0);
</script>

{#if payout}
	{#key payout.id}
		<BeatCard ms={PAYOUT_MS} width="min(20rem, 100%)">
			<span class="head">Year {payout.beat.year + 1} income</span>
			<ul class="rows">
				{#each rows as r, i (r.seat)}
					<li style:--i={i} class:lead={r.paid === top && top > 0}>
						<SeatChip seat={r.seat} name={name(r.seat)} size="xs" />
						<span class="who">
							<span class="truncate font-semibold">{r.seat === me ? 'You' : name(r.seat)}</span>
							{#if r.best}<span class="truncate text-ink-soft">{r.best}</span>{/if}
						</span>
						<span class="paid">+{marksShort(Math.round((r.paid * k) / 1000) * 1000)}</span>
					</li>
				{/each}
			</ul>
		</BeatCard>
	{/key}
{/if}

<style>
	.head {
		font-size: 0.8rem;
		font-weight: 650;
		letter-spacing: 0.02em;
		color: var(--ink-soft);
		text-transform: uppercase;
	}
	.rows {
		display: flex;
		width: 100%;
		flex-direction: column;
		gap: 0.3rem;
	}
	.rows li {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		border-radius: 0.75rem;
		padding: 0.25rem 0.5rem 0.25rem 0.3rem;
		font-size: 0.85rem;
		animation: rise 0.3s ease-out both;
		animation-delay: calc(0.15s + var(--i) * 0.08s);
	}
	.rows li.lead {
		background: var(--surface-2);
	}
	.who {
		display: flex;
		min-width: 0;
		flex: 1;
		flex-direction: column;
		line-height: 1.2;
	}
	.who > :last-child:not(:first-child) {
		font-size: 0.72rem;
	}
	.paid {
		font-size: 1.05rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	@keyframes rise {
		0% {
			opacity: 0;
			transform: translateY(0.3rem);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rows li {
			animation: none;
		}
	}
</style>
