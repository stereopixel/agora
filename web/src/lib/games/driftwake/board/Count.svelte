<!--
	Where everyone's Prestige came from, on one sheet: a row for each player, a column for each kind,
	filled for everyone at once as the end of the game is counted (`closing.ts`). It takes no taps.
-->
<script lang="ts">
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import { useArt } from '#lib/skins/art.js';
	import { KINDS, signed, type CountScene } from '../closing.js';
	import { paint } from '../paint.js';
	import type { Seat } from './seat.js';

	interface Props {
		scene: CountScene;
		me: number;
		seat: (s: number) => Seat;
	}
	let { scene, me, seat }: Props = $props();
	const art = useArt('driftwake');
	/** As the cards are laid out: you, then the others in turn. */
	const order = $derived(scene.totals.map((_, k) => (me + k) % scene.totals.length));
</script>

<div class="moment" aria-hidden="true">
	<table class="pop-sheet" data-count>
		<thead>
			<tr>
				<th></th>
				{#each KINDS as k, i (k.id)}
					<th class:on={scene.counting === i}>{k.label}</th>
				{/each}
				<th><img src={paint.prestige(art())} alt="" /></th>
			</tr>
		</thead>
		<tbody>
			{#each order as s (s)}
				{@const who = seat(s)}
				<tr
					class:won={scene.winners.includes(s)}
					style:--seat={seatVar(s, 'tag')}
					style:--on-seat={seatVar(s, 'on')}
				>
					<th class="who">
						<span>
							<SeatChip seat={s} name={who.name} avatar={who.avatar} bot={who.bot} size="sm" />
							<b>{who.name}</b>
						</span>
					</th>
					{#each scene.cells[s] as n, i (i)}
						<td class="num" class:on={scene.counting === i}>
							{#if n !== null}<span class:bad={n < 0} class:none={!n}>{signed(n)}</span>{/if}
						</td>
					{/each}
					<td class="num total">
						{#key scene.totals[s]}<b>{scene.totals[s]}</b>{/key}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.moment {
		position: absolute;
		z-index: 9;
		inset: 0;
		container-type: size;
		display: grid;
		place-items: center;
		background: color-mix(in srgb, var(--dw-space) 72%, transparent);
		pointer-events: none;
	}
	table {
		width: min(44rem, 96cqw);
		border-collapse: separate;
		border-spacing: 0;
		table-layout: fixed;
		padding: 0.8rem 1rem 1rem;
		color: var(--ink);
	}
	th,
	td {
		height: min(4.2rem, 13cqh);
		padding: 0 0.3rem;
		text-align: center;
	}
	thead th {
		height: 2.8rem;
		font: 700 1rem/1.1 var(--font-brand);
		color: var(--ink-soft);
	}
	thead th:first-child {
		width: 32%;
	}
	thead img {
		display: inline-block;
		width: 2rem;
		height: 2rem;
		object-fit: contain;
	}
	tbody :is(th, td) {
		border-top: 1.5px solid var(--line);
	}
	.on {
		background: var(--surface-2);
	}
	thead .on {
		border-radius: 0.5rem 0.5rem 0 0;
		color: var(--ink);
	}
	.who span {
		display: flex;
		min-width: 0;
		align-items: center;
		gap: 0.5rem;
	}
	.who b {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font: 700 1.1rem/1.3 var(--font-brand);
	}
	td {
		font: 800 1.5rem/1 var(--font-brand);
	}
	td :is(span, b) {
		display: inline-block;
		animation: land 0.34s cubic-bezier(0.3, 0.7, 0.3, 1.5);
	}
	.bad {
		color: var(--danger);
	}
	.none {
		color: var(--ink-soft);
		font-weight: 600;
	}
	.total {
		font-size: 1.9rem;
	}
	.won :is(th, td) {
		border-top-color: transparent;
		background: var(--seat);
		color: var(--on-seat);
	}
	.won :is(.bad, .none) {
		color: inherit;
	}
	.won th {
		border-radius: 0.6rem 0 0 0.6rem;
	}
	.won .total {
		border-radius: 0 0.6rem 0.6rem 0;
	}
	@container (max-width: 34rem) {
		table {
			padding: 0.4rem 0.5rem 0.6rem;
		}
		thead th {
			padding: 0;
			font-size: 0.75rem;
		}
		thead th:first-child {
			width: 25%;
		}
		thead img {
			width: 1.6rem;
			height: 1.6rem;
		}
		.who {
			padding: 0 0.2rem;
		}
		.who span {
			gap: 0.3rem;
		}
		.who b {
			font-size: 0.9rem;
		}
		td {
			font-size: 1.2rem;
		}
		.total {
			font-size: 1.5rem;
		}
	}
	@keyframes land {
		from {
			transform: scale(1.35);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		td :is(span, b) {
			animation: none;
		}
	}
</style>
