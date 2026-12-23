<!--
	The tables of the tavern shown: each guest's card as large as the room allows, the die they want
	and what they pay on it, and the die given to them over it. A table is tapped to put a die down,
	take it back, collect it, or send its guest away.
-->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import type { PlayerView } from '#lib/engine/taproom.js';
	import CardFace from '../CardFace.svelte';
	import Die from '../Die.svelte';
	import type { Marks } from '../marks.js';
	import { paint } from '../paint.js';
	import { diceAt, liftsFor } from '../plan.js';
	import type { Planner } from '../planner.svelte.js';
	import { heldTable } from '../story.js';
	import { guestText } from '../words.js';

	interface Props {
		p: PlayerView;
		seat: number;
		/** Your own tavern: it can be tapped. */
		yours: boolean;
		plan: Planner;
		marks: Marks | null;
		held: ReadonlyMap<string, unknown>;
	}
	let { p, seat, yours, plan, marks, held }: Props = $props();
	const on = (i: number) => diceAt(p, { type: 'table', index: i })[0];
	const pressed = (i: number) =>
		plan.staged?.from === `table:${i}` || (plan.aim?.type === 'table' && plan.aim.index === i);
	const says = (i: number) => {
		const t = p.tables[i];
		const d = on(i);
		return `Table ${i + 1}: ${t ? guestText(t.face) : 'free'}${d ? `, a ${d.value} on it` : ''}`;
	};
</script>

<ul
	class="tables"
	style="--n: {Math.max(3, p.tables.length)}"
	data-tut={yours ? 'tables-row' : undefined}
>
	{#each p.tables as t, i (i)}
		{@const d = on(i)}
		{@const here = t && !held.has(heldTable(seat, i))}
		<li data-table={i}>
			{#if here}
				<button
					type="button"
					class="seat"
					class:pressed={yours && pressed(i)}
					disabled={!yours}
					data-tut={yours ? `table:${i}` : undefined}
					aria-label={says(i)}
					onclick={() => plan.tapSpace({ type: 'table', index: i })}
				>
					<CardFace face={t.face} count={t.count} width={null}>
						{#if d}
							<span class="given">
								<Die
									value={d.value}
									seat={d.white ? null : seat}
									size={null}
									boost={liftsFor(p, { type: 'table', index: i }, d.value) ?? 0}
								/>
							</span>
						{/if}
					</CardFace>
					{#if marks?.tables.has(i)}<ActMark radius={12} inset={3} still={marks.still} />{/if}
				</button>
			{:else}
				<span class="empty"><img src={paint.tableEmpty()} alt="" /><small>Free table</small></span>
			{/if}
		</li>
	{/each}
</ul>

<style>
	.tables {
		--gap: 0.7rem;
		/* as large as the height or the row allows, whichever is less */
		--w: max(4.2rem, min(100cqh / 1.4, (100cqw - (var(--n) - 1) * var(--gap)) / var(--n), 13rem));
		display: flex;
		align-items: center;
		justify-content: safe center;
		gap: var(--gap);
		width: 100%;
		height: 100%;
		overflow: auto hidden;
		scrollbar-width: none;
	}
	li {
		position: relative;
		width: var(--w);
		flex: none;
		aspect-ratio: 5 / 7;
	}
	.seat {
		position: relative;
		display: block;
		width: 100%;
		border-radius: 0.75rem;
		padding: 0;
		text-align: left;
		transition: translate 0.12s;
	}
	.seat:not(:disabled):hover {
		translate: 0 -2px;
	}
	.pressed {
		outline: 3px solid var(--accent);
		outline-offset: 3px;
	}
	/* over the guest, clear of what the card says at its foot */
	.given {
		position: absolute;
		inset: 0 0 30%;
		display: grid;
		place-items: center;
		--die: clamp(2rem, calc(var(--w) * 0.36), 4rem);
		filter: drop-shadow(0 3px 5px rgb(0 0 0 / 0.55));
	}
	.empty {
		display: grid;
		height: 100%;
		place-content: center;
		justify-items: center;
		gap: 0.3rem;
		border: 2px dashed color-mix(in srgb, var(--tp-paper) 45%, transparent);
		border-radius: 0.75rem;
		color: var(--tp-paper);
	}
	.empty img {
		width: 60%;
		opacity: 0.7;
	}
	small {
		font-size: 0.75rem;
	}
	@media (max-width: 1023px) and (orientation: portrait),
		(max-height: 540px) and (min-aspect-ratio: 4/3) {
		.tables {
			--gap: 0.4rem;
		}
	}
</style>
