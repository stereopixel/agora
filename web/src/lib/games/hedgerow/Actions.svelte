<!-- The four things a turn can be, in the bar: play a bird, or feed, lay or draw in the colour of its
     habitat. Always all four on your turn, each with what it gives now, or why it can't be. Pointing
     at one lights its row. -->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import type { Habitat, PlayerView } from '#lib/engine/hedgerow.js';
	import { HABITATS } from '#lib/engine/hedgerow.js';
	import { oneMore, yieldOf } from './data.js';
	import type { Moves } from './moves.svelte.js';
	import Sign from './Sign.svelte';
	import { hue, type Sign as SignId } from './symbols.js';
	import { DOES } from './text.js';

	let { moves, player, wide }: { moves: Moves; player: PlayerView; wide: boolean } = $props();
	const playable = $derived(moves.marks.hand.size);
	const why = $derived(
		playable
			? `${playable} ready`
			: !player.hand
				? 'None in hand'
				: wide
					? 'Can’t pay for one'
					: 'Can’t pay'
	);
	const GETS: Record<Habitat, SignId> = { copse: 'die', meadow: 'egg', mere: 'card' };
</script>

<div class="actions" class:wide data-tut="turn">
	<button
		class="play"
		disabled={!playable}
		onclick={moves.choose}
		data-tut="do:play"
		aria-label="Play a bird: {why}"
	>
		{#if wide}<Sign of="card" size={1.5} />{/if}
		<span><b>{wide ? 'Play a bird' : 'Play'}</b><small>{why}</small></span>
		{#if playable}<ActMark radius={10} inset={2} long />{/if}
	</button>
	{#each HABITATS as h, i (h)}
		{@const n = player.rows[i].length}
		{@const can = moves.marks.use.has(h)}
		<button
			style:--h={hue(h)}
			disabled={!can}
			onclick={() => moves.send({ type: 'use', habitat: h })}
			onpointerenter={() => (moves.pointed = h)}
			onpointerleave={() => (moves.pointed = null)}
			onfocus={() => (moves.pointed = h)}
			onblur={() => (moves.pointed = null)}
			data-tut="do:{h}"
		>
			{#if wide}<Sign of={h} size={1.5} />{/if}
			<span>
				<b>{DOES[h]}</b>
				<small class="num">
					{yieldOf(h, n)}<Sign of={GETS[h]} size={1.25} named />{#if oneMore(n)}<i>+1</i>{/if}
				</small>
			</span>
			{#if can}<ActMark radius={10} inset={2} long />{/if}
		</button>
	{/each}
</div>

<style>
	.actions {
		display: grid;
		width: 100%;
		grid-template-columns: 1.25fr repeat(3, minmax(0, 1fr));
		gap: 0.45rem;
		padding: 2px;
	}
	.wide {
		width: auto;
		grid-template-columns: 11.5rem repeat(3, 8.2rem);
		gap: 0.7rem;
	}
	button {
		position: relative;
		display: flex;
		min-width: 0;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.5rem;
		border-radius: 0.65rem;
		background: var(--h, var(--hg-ink));
		padding: 0.15rem 0.6rem;
		color: var(--hg-paper);
		text-align: left;
		--sign-plate: var(--hg-paper);
	}
	/* a pale edge for the moving dashes to stand out on */
	button:enabled {
		box-shadow: inset 0 0 0 4px var(--hg-paper);
	}
	button:hover:enabled {
		filter: brightness(1.15);
	}
	button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	button:disabled {
		background: none;
		box-shadow: inset 0 0 0 1.5px var(--line-strong);
		color: var(--ink-soft);
	}
	span {
		display: grid;
		min-width: 0;
	}
	b {
		font: 800 1rem/1.2 var(--font-brand);
		white-space: nowrap;
	}
	small {
		display: flex;
		align-items: center;
		gap: 0.15rem;
		font-size: 0.8125rem;
		font-weight: 650;
		line-height: 1.25;
		white-space: nowrap;
	}
	i {
		margin-left: 0.25rem;
		font-style: normal;
	}
	.actions:not(.wide) button {
		padding-inline: 0.45rem;
	}
</style>
