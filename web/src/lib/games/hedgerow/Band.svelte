<!--
	Whose reserve is on the board, always in the same place over it: in its owner's colour, with their
	picture and what they have (yours is beside it already). On another player's board the way back to yours is here. On
	a phone it holds your food itself, to tap. Its height never changes.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/hedgerow.js';
	import { FOODS } from '#lib/engine/hedgerow.js';
	import { useArt } from '#lib/skins/art.js';
	import { TWITCHER } from './mat.js';
	import { paint } from './paint.js';
	import Sign from './Sign.svelte';

	interface Props {
		pub: PublicView;
		seat: number;
		mine: boolean;
		name: string;
		avatar?: string | null;
		bot?: boolean;
		wide: boolean;
		/** What they are doing: "Their turn". */
		doing?: string;
		/** A phone: your food, to tap. */
		food?: Snippet;
		/** Absent while the story shows this board. */
		onback?: () => void;
	}
	let { pub, seat, mine, name, avatar, bot, wide, doing = '', food, onback }: Props = $props();
	const art = useArt('hedgerow');
	const p = $derived(pub.players[seat]);
	const twitcher = $derived(!!pub.twitcher && seat === TWITCHER);
	const eggs = $derived(p?.rows.flat().reduce((n, b) => n + b.eggs, 0) ?? 0);
	const title = $derived(twitcher ? 'The Twitcher' : mine ? 'Your reserve' : `${name}’s reserve`);
</script>

<div
	class="band"
	class:wide
	class:mine
	data-band={seat}
	data-tut="band"
	style:--seat={seatVar(seat, 'tag')}
	style:--on-seat={seatVar(seat, 'on')}
	aria-label={title}
>
	<SeatChip
		{seat}
		{name}
		{avatar}
		bot={bot && !twitcher}
		portrait={twitcher ? paint.twitcher(art()) : undefined}
		size="xs"
	/>
	<b class="title">{wide || !mine ? title : 'You'}</b>
	{#if wide && doing}<span class="doing">{doing}</span>{/if}
	{#if mine && food}
		<span class="yours">{@render food()}</span>
	{:else if p}
		<span class="has num">
			{#each mine ? [] : FOODS as f, i (f)}
				<span class:none={!p.food[i]} data-band-food={f}>
					<Sign of={f} size={1.5} named />{#key p.food[i]}<b>{p.food[i]}</b>{/key}
				</span>
			{/each}
			{#if wide}
				{#if !mine}<i></i>{/if}
				<span title="Eggs on the birds"><Sign of="egg" size={1.4} named /><b>{eggs}</b></span>
				{#if !mine}
					<span title="Birds in hand" data-band-hand>
						<Sign of="card" size={1.4} named />{#key p.hand}<b>{p.hand}</b>{/key}
					</span>
					<span title="Turns left this round">
						<Sign of="turn" size={1.3} named /><b>{p.left}</b>
					</span>
				{/if}
			{/if}
		</span>
	{/if}
	{#if !mine && onback}
		<button class="back" onclick={onback} data-tut="back">
			{wide ? 'Back to yours' : 'Yours'}
		</button>
	{/if}
</div>

<style>
	.band {
		display: flex;
		height: 2.9rem;
		min-width: 0;
		align-items: center;
		gap: 0.4rem;
		border: 2px solid var(--hg-ink);
		border-radius: 0.7rem;
		background: var(--seat);
		padding: 0 0.3rem;
		color: var(--on-seat);
	}
	.wide {
		height: 2.5rem;
		gap: 0.6rem;
		padding: 0 0.35rem 0 0.5rem;
	}
	.title {
		overflow: hidden;
		min-width: 0;
		font: 800 0.9rem/1.1 var(--font-brand);
		text-overflow: ellipsis;
	}
	.wide .title {
		flex: none;
		font-size: 1.2rem;
		white-space: nowrap;
	}
	.doing {
		overflow: hidden;
		min-width: 0;
		font-size: 0.875rem;
		font-weight: 650;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	/* the things on paper, so every picture reads on every colour */
	.has {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.35rem;
		margin-left: auto;
		border-radius: 0.5rem;
		background: var(--hg-paper);
		padding: 0.15rem 0.4rem;
		color: var(--hg-ink);
		font-size: 0.95rem;
	}
	.wide .has {
		gap: 0.6rem;
		padding: 0.15rem 0.7rem;
	}
	.has > span {
		display: inline-flex;
		align-items: center;
		gap: 0.15rem;
	}
	.has b {
		min-width: 0.65em;
		font-weight: 800;
		animation: bump 0.32s cubic-bezier(0.3, 1.6, 0.5, 1);
	}
	.has i {
		align-self: stretch;
		border-left: 1.5px solid color-mix(in srgb, var(--hg-ink) 30%, transparent);
	}
	.none :global(.sign) {
		opacity: 0.6;
		filter: grayscale(0.7);
	}
	.yours {
		min-width: 0;
		flex: 1;
	}
	.back {
		min-height: 2.75rem;
		flex: none;
		margin-block: -0.2rem;
		border-radius: 0.5rem;
		background: var(--hg-paper);
		padding: 0 0.6rem;
		color: var(--hg-ink);
		font-size: 0.875rem;
		font-weight: 750;
	}
	.wide .back {
		min-height: 1.9rem;
		margin-block: 0;
		padding: 0 0.9rem;
	}
	.back:hover {
		background: var(--hg-now);
	}
	@keyframes bump {
		from {
			transform: scale(1.5);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.has b {
			animation: none;
		}
	}
</style>
