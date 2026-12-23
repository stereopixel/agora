<!--
	Tickets just drawn, to keep or give back: a see-through panel over the map's edge, so the cities
	can be looked at while choosing. A picked ticket is ticked, solid, and stays lit on the map.
-->
<script lang="ts">
	import { room } from './room.svelte.js';
	import Icon from '#lib/design/Icon.svelte';
	import ActMark from '#lib/design/ActMark.svelte';
	import MarginDock from '#lib/design/table/MarginDock.svelte';
	import PromptAction from '#lib/design/PromptAction.svelte';
	import type { TicketView } from '#lib/engine/mainline.js';
	import { city, isLong, RULES } from './data.js';
	import TicketPic from './TicketPic.svelte';

	interface Props {
		offered: readonly TicketView[];
		kept: readonly number[];
		least: number;
		wide: boolean;
		busy: boolean;
		/** The panel's height in pixels (`MarginDock`). */
		height?: number;
		onkeep: (card: number) => void;
		onpoint: (ticket: number | null) => void;
		ondone: () => void;
	}
	let {
		offered,
		kept,
		least,
		wide,
		busy,
		height = $bindable(0),
		onkeep,
		onpoint,
		ondone
	}: Props = $props();
	/** Little height (a phone, also on its side): small pictures, and the answer up in the head. */
	const low = $derived(!wide || room.short);
	const short = $derived(Math.max(0, least - kept.length));
</script>

<MarginDock
	bind:height
	label="Tickets to choose from"
	{wide}
	tut="choose"
	foot={low ? undefined : keep}
>
	{#snippet head()}
		{#if low}{@render keep()}{:else}<b class="title">Tickets</b>{/if}
	{/snippet}
	<ul class:small={low} class:pair={!wide}>
		{#each offered as t (t.card)}
			{@const r = RULES.tickets[t.ticket]}
			{@const on = kept.includes(t.card)}
			<li>
				<button
					data-tut="offer:{t.ticket}"
					aria-pressed={on}
					onpointerenter={(e) => e.pointerType === 'mouse' && onpoint(t.ticket)}
					onpointerleave={() => onpoint(null)}
					onclick={() => onkeep(t.card)}
				>
					<span class="pic">
						<TicketPic ticket={t.ticket} />
						<span class="box">
							{#if on}<Icon name="check" size={16} />{/if}
						</span>
					</span>
					<span class="ends">
						<span>{city(r.a)} –</span> <span>{city(r.b)}</span>
					</span>
					<b class="num">
						{r.points}{#if isLong(t.ticket)}<small>long</small>{/if}
					</b>
					{#if short && !on}<ActMark radius={9} inset={3} />{/if}
				</button>
			</li>
		{/each}
	</ul>
</MarginDock>

<!-- in the panel's head on a phone, so all the tickets fit -->
{#snippet keep()}
	<PromptAction
		label={short ? `Pick ${short} more` : `Keep ${kept.length}`}
		disabled={!!short || busy}
		tut="keep"
		onclick={ondone}
	/>
{/snippet}

<style>
	.title {
		font: 700 1.05rem var(--font-brand);
	}
	ul {
		display: grid;
		/* one under the other: beside each other the longest names don't fit */
		grid-template-columns: minmax(0, 1fr);
		gap: 0.55rem;
	}
	button {
		position: relative;
		display: flex;
		width: 100%;
		min-height: 3.4rem;
		align-items: center;
		gap: 0.5rem;
		border: 2px solid var(--ink);
		border-radius: 0.6rem;
		background: var(--dock-fill);
		padding: 0.4rem 0.6rem;
		text-align: left;
		font-size: 0.9rem;
		font-weight: 700;
		line-height: 1.25;
	}
	button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
		box-shadow: 3px 3px 0 var(--ink);
		text-shadow: none;
	}
	.pic {
		position: relative;
		width: 5.9rem;
		flex: none;
		overflow: hidden;
		border: 1.5px solid var(--ml-ink);
		border-radius: 0.4rem;
	}
	/* the tick sits on the picture's corner */
	.box {
		position: absolute;
		top: 0.2rem;
		left: 0.2rem;
		display: grid;
		width: 1.5rem;
		height: 1.5rem;
		flex: none;
		place-items: center;
		border: 2px solid var(--ink);
		background: var(--surface);
		border-radius: 0.35rem;
	}
	[aria-pressed='true'] .box {
		background: var(--accent-ink);
		color: var(--accent);
	}
	.small .pic {
		width: 2.8rem;
	}
	.small .box {
		top: 0.1rem;
		left: 0.1rem;
		width: 1.05rem;
		height: 1.05rem;
		border-width: 1.5px;
	}
	/* a phone: two by two without the pictures, so all of them show; the map lights the pressed one */
	.pair {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
	.small.pair .pic {
		width: 1.05rem;
		border: 0;
		overflow: visible;
	}
	.pair .pic > :global(svg) {
		display: none;
	}
	.pair .box {
		position: static;
	}
	.ends {
		min-width: 0;
		flex: 1;
	}
	.ends span {
		display: inline-block;
	}
	small {
		display: block;
		font: 600 0.75rem var(--font-sans);
	}
	.small {
		gap: 0.35rem;
	}
	.small button {
		min-height: 2.75rem;
		border-width: 1.5px;
		gap: 0.35rem;
		padding: 0.15rem 0.4rem;
		font-size: 0.82rem;
		line-height: 1.15;
	}
	.small .num {
		font-size: 1.15rem;
		line-height: 1;
	}
	.num {
		text-align: center;
		font: 800 1.4rem var(--font-brand);
	}
</style>
