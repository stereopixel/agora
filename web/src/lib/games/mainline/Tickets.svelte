<!--
	Your tickets, one line each: its piece of the map, the two cities, the points, green with a tick once they are joined.
	Pointing at one lights it on the map; a tap keeps it lit, and the line turns solid ink.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import type { TicketView } from '#lib/engine/mainline.js';
	import { city, RULES } from './data.js';
	import TicketPic from './TicketPic.svelte';

	interface Props {
		tickets: readonly TicketView[];
		/** The one held lit by a tap. */
		pinned: number | null;
		onpoint: (ticket: number | null) => void;
		onpin: (ticket: number) => void;
	}
	let { tickets, pinned, onpoint, onpin }: Props = $props();
</script>

<ul data-tut="tickets">
	{#each tickets as t (t.card)}
		<li>
			<button
				class:done={t.done || t.borrowed}
				aria-pressed={pinned === t.ticket}
				onpointerenter={(e) => e.pointerType === 'mouse' && onpoint(t.ticket)}
				onpointerleave={() => onpoint(null)}
				onclick={() => onpin(t.ticket)}
			>
				<span class="pic"><TicketPic ticket={t.ticket} /></span>
				<span class="name">
					{city(RULES.tickets[t.ticket].a)} –<br />{city(
						RULES.tickets[t.ticket].b
					)}{#if t.borrowed}<small> by a station</small>{/if}
				</span>
				{#if t.done || t.borrowed}<span class="tick"><Icon name="check" size={13} /></span>{/if}
				<b class="num">{RULES.tickets[t.ticket].points}</b>
			</button>
		</li>
	{:else}
		<li class="text-sm text-ink-soft">No tickets yet.</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		gap: 0.35rem;
	}
	button {
		display: flex;
		width: 100%;
		min-height: 2.9rem;
		align-items: center;
		gap: 0.5rem;
		border: 1.5px solid transparent;
		border-radius: 0.6rem;
		background: var(--surface-2);
		padding: 0.25rem 0.65rem 0.25rem 0.25rem;
		text-align: left;
		font-size: 0.88rem;
		font-weight: 600;
		line-height: 1.2;
	}
	button:hover {
		border-color: var(--ink);
	}
	.name {
		flex: 1;
	}
	small {
		color: var(--ink-soft);
		font-weight: 500;
	}
	.pic {
		width: 3.9rem;
		flex: none;
		overflow: hidden;
		border: 1.5px solid var(--ml-ink);
		border-radius: 0.4rem;
	}
	b.num {
		font: 800 1.1rem var(--font-brand);
	}
	.tick {
		display: grid;
		width: 1.15rem;
		height: 1.15rem;
		flex: none;
		place-items: center;
		border-radius: 50%;
		background: var(--good);
		color: var(--surface);
	}
	.done {
		background: var(--good-soft);
	}
	button[aria-pressed='true'] {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--surface);
	}
	[aria-pressed='true'] small {
		color: inherit;
	}
</style>
