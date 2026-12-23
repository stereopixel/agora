<!--
	The end of the game: the score sheet, filled in one score at a time. Above it, whose points are being
	counted, what for, and everything that earned them; the number lands on the sheet, and in the total,
	once that has been seen.
-->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/colossi.js';
	import { EACH, type CountScene } from './closing.js';
	import Mark from './Mark.svelte';
	import Source from './Source.svelte';
	import { signed } from './story.js';
	import type { CoSymbol } from './symbols.js';
	import { COLUMNS } from './trend.js';

	interface Props {
		scene: CountScene;
		pub: PublicView;
		me: number;
		who: (seat: number) => string;
	}
	let { scene, pub, me, who }: Props = $props();
	const MARKS: readonly CoSymbol[] = [
		'victory',
		'coin',
		'stage',
		'civic',
		'learning',
		'trade',
		'guild'
	];
	const seats = $derived(pub.cities.map((_, i) => (me + i) % pub.seats));
</script>

<section class="count" aria-label="The final count" data-count {@attach paced}>
	<div
		class="told"
		style:--seat={seatVar(scene.seat, 'tag')}
		style:--on-seat={seatVar(scene.seat, 'on')}
	>
		<header>
			<b>{who(scene.seat)}</b>
			<span><Mark of={MARKS[scene.column]} size={24} label="" />{COLUMNS[scene.column][1]}</span>
			<b class="points" class:wait={!scene.counted} class:bad={scene.points < 0}>
				{signed(scene.points)}
			</b>
		</header>
		{#key `${scene.seat}:${scene.column}`}
			<div class="sources">
				{#each scene.lines as line, i (i)}
					<span class="one" style:--d="{Math.min(i, 8) * EACH + 150}ms">
						<Source {line} city={pub.cities[scene.seat]} {who} />
					</span>
				{/each}
			</div>
		{/key}
	</div>
	<table>
		<thead>
			<tr>
				<td></td>
				{#each COLUMNS as [id, label], c (id)}
					<th scope="col" class:now={c === scene.column}>
						<Mark of={MARKS[c]} size={24} {label} />
					</th>
				{/each}
				<th scope="col"><Mark of="point" size={26} label="Total" /></th>
			</tr>
		</thead>
		<tbody>
			{#each seats as s (s)}
				<tr class:active={s === scene.seat} style:--seat={seatVar(s)}>
					<th scope="row">{who(s)}</th>
					{#each scene.cells[s] as n, c (c)}
						<td class:now={s === scene.seat && c === scene.column}>{n ?? ''}</td>
					{/each}
					<td class="total">{scene.totals[s]}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</section>

<style>
	.count {
		display: grid;
		min-height: 0;
		height: 100%;
		align-content: center;
		justify-items: center;
		gap: 0.7rem;
	}
	.told,
	table {
		width: min(58rem, 100%);
		border: var(--ui-w) solid var(--ui-panel-line);
		border-radius: 0.85rem;
		background: var(--surface);
	}
	.told {
		overflow: hidden;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.8rem;
		background: var(--seat);
		padding: 0.4rem 0.8rem;
		color: var(--on-seat);
		font: 750 1.05rem/1.2 var(--font-brand);
	}
	header span {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	header > b:first-child {
		overflow: hidden;
		font-size: 1.2rem;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.points {
		margin-left: auto;
		border-radius: 0.5rem;
		background: var(--surface);
		padding: 0.05rem 0.7rem;
		color: var(--ink);
		font-size: 1.5rem;
		animation: land 320ms cubic-bezier(0.3, 0.7, 0.3, 1.5);
	}
	.points.bad {
		color: var(--danger);
	}
	.wait {
		visibility: hidden;
		animation: none;
	}
	/* always as tall, so the sheet under it holds still */
	.sources {
		display: flex;
		height: 9rem;
		align-items: center;
		justify-content: safe center;
		gap: 0.4rem;
		overflow: hidden;
		padding: 0.5rem;
	}
	.one {
		min-width: 0;
		flex: 0 1 auto;
		animation: up 240ms ease-out var(--d) backwards;
	}
	table {
		border-collapse: separate;
		border-spacing: 0;
		padding: 0.35rem 0.6rem 0.5rem;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	thead th {
		padding-block: 0.2rem;
	}
	tbody th {
		max-width: 9rem;
		overflow: hidden;
		border-left: 0.4rem solid var(--seat);
		padding-left: 0.5rem;
		text-align: left;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 700;
	}
	tbody td,
	tbody th {
		height: 1.95rem;
		border-top: 1px solid var(--line);
	}
	tbody .now,
	thead .now {
		border-radius: 0.4rem;
		background: var(--accent-soft);
		font-weight: 800;
	}
	.total {
		font: 800 1.2rem/1 var(--font-brand);
	}
	@media (max-width: 640px) {
		header {
			gap: 0.5rem;
			padding-inline: 0.6rem;
		}
		.sources {
			height: 14.5rem;
			flex-wrap: wrap;
			align-content: center;
			gap: 0.35rem 0.15rem;
			padding: 0.3rem;
		}
		table {
			padding-inline: 0.3rem;
		}
		tbody th {
			max-width: 4.6rem;
			padding-left: 0.3rem;
			font-size: 0.8125rem;
		}
	}
	/* a phone on its side: what earned the points beside the sheet */
	@media (max-height: 540px) and (min-aspect-ratio: 4/3) {
		.count {
			grid-template-columns: minmax(0, 5fr) minmax(0, 8fr);
			align-items: start;
		}
		.sources {
			height: 11.5rem;
			flex-wrap: wrap;
			align-content: center;
		}
		tbody td,
		tbody th {
			height: 1.6rem;
		}
	}
	@keyframes up {
		from {
			opacity: 0;
			transform: translateY(0.6rem);
		}
	}
	@keyframes land {
		from {
			transform: scale(1.25);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.one,
		.points {
			animation: none;
		}
	}
</style>
