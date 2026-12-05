<!--
	Everyone at the table in one strip along the top of the board: points, followers still in
	supply, whose turn it is, and the tiles left in the box.
-->
<script lang="ts">
	import SeatChip from '#lib/design/SeatChip.svelte';

	interface Seat {
		name: string;
		avatar: string | null;
		bot: boolean;
		online: boolean;
		score: number;
		supply: number;
		awaited: boolean;
	}
	interface Props {
		seats: Seat[];
		me: number;
		pile: number;
	}
	let { seats, me, pile }: Props = $props();
	const crowded = $derived(seats.length > 2);
</script>

<ul class="strip" class:crowded aria-label="Players">
	{#each seats as s, i (i)}
		<li class="seat" class:turn={s.awaited} aria-current={s.awaited ? 'true' : undefined}>
			<SeatChip seat={i} name={s.name} avatar={s.avatar} size="sm" bot={s.bot} online={s.online} />
			<span class="info">
				<span class="line">
					<span class="name">{i === me ? 'You' : s.name}</span>
					<span class="score" title="Points">{s.score}</span>
				</span>
				<span
					class="pips"
					style="color: var(--seat-{i})"
					role="img"
					aria-label="{s.supply} followers in supply"
				>
					{#each { length: 7 } as _, n (n)}
						<span class="pip" class:out={n >= s.supply}></span>
					{/each}
				</span>
			</span>
		</li>
	{/each}
	<li class="pile" title="Tiles left to draw">
		<span class="score">{pile}</span>
		<span class="name">tiles</span>
	</li>
</ul>

<style>
	.strip {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.35rem;
		color: var(--ink);
	}
	.seat,
	.pile {
		display: flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 2.75rem;
		padding: 0.25rem 0.6rem 0.25rem 0.3rem;
		border-radius: 999px;
		background: var(--surface);
		box-shadow: var(--shadow-float);
	}
	.pile {
		flex-direction: column;
		justify-content: center;
		gap: 0;
		padding-inline: 0.7rem;
		line-height: 1.05;
	}
	.seat.turn {
		outline: 3px solid var(--accent);
	}
	.info {
		display: flex;
		flex-direction: column;
		gap: 2px;
		line-height: 1.1;
	}
	.line {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		justify-content: space-between;
	}
	.name {
		max-width: 6.5rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--ink-soft);
	}
	.score {
		font-size: 1.1rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}
	.pips {
		display: inline-flex;
		gap: 2px;
	}
	.pip {
		width: 0.45rem;
		height: 0.45rem;
		border-radius: 999px;
		background: currentColor;
	}
	.pip.out {
		background: transparent;
		box-shadow: inset 0 0 0 1px currentColor;
		opacity: 0.55;
	}
	@media (max-width: 40rem) {
		.crowded {
			gap: 0.25rem;
		}
		.crowded .name {
			max-width: 2.6rem;
		}
		.crowded .seat,
		.crowded .pile {
			gap: 0.2rem;
			padding-inline: 0.2rem 0.35rem;
		}
		.crowded .pile {
			gap: 0;
			padding-inline: 0.45rem;
		}
		.crowded .pips {
			gap: 1px;
		}
		.crowded .pip {
			width: 0.34rem;
			height: 0.34rem;
		}
	}
</style>
