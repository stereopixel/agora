<!-- What everyone shares, in one row over the reserve: the deck, the path of three birds, the feeder
     and (where there is room) the surveys. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Face, PublicView } from '#lib/engine/hedgerow.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import { cssUrl, useArt } from '#lib/skins/art.js';
	import BirdCard from './BirdCard.svelte';
	import { bird } from './data.js';
	import Die from './Die.svelte';
	import type { Marks } from './marks.js';
	import { paint } from './paint.js';

	interface Props {
		pub: PublicView;
		wide: boolean;
		marks: Marks;
		/** The die of two foods is being asked about. */
		either: boolean;
		/** The dice are being thrown (the story). */
		rolling?: boolean;
		ondeck: () => void;
		onpath: (slot: number) => void;
		ondie: (face: Face) => void;
		onread: (id: number) => void;
		surveys?: Snippet;
	}
	let {
		pub,
		wide,
		marks,
		either,
		rolling = false,
		ondeck,
		onpath,
		ondie,
		onread,
		surveys
	}: Props = $props();
	const art = useArt('hedgerow');
</script>

<div class="common" class:wide>
	<button
		class="deck"
		disabled={!marks.deck}
		onclick={ondeck}
		data-deck
		data-tut="deck"
		aria-label="Draw a bird unseen from the deck, {pub.deck} left"
		style:background-image={cssUrl(paint.back('bird', art()))}
	>
		<span class="num">{pub.deck}{wide ? ' left' : ''}</span>
		{#if marks.deck}<ActMark radius={9} inset={1} />{/if}
	</button>
	{#each pub.path as id, slot (slot)}
		<div class="slot" style:grid-column={slot + 2} data-path={slot} data-tut="path:{slot}">
			{#if id !== null}
				{@const can = marks.path.has(slot)}
				<BirdCard
					{id}
					tiny={!wide}
					lit={can}
					label={can ? `Take the ${bird(id).name}` : undefined}
					onclick={can ? () => onpath(slot) : wide ? undefined : () => onread(id)}
				/>
			{/if}
		</div>
	{/each}
	<div
		class="feeder"
		class:taking={marks.dice}
		class:rolling
		data-feeder
		data-tut="feeder"
		aria-label="The feeder: {pub.tray.length} dice"
	>
		{#each pub.tray as face, i (i)}
			<Die
				{face}
				lit={marks.dice}
				on={either && face === 'either'}
				onclick={marks.dice ? () => ondie(face) : undefined}
			/>
		{/each}
	</div>
	{@render surveys?.()}
</div>

<style>
	.common {
		display: grid;
		min-height: 0;
		grid-template-columns: subgrid;
		grid-template-rows: minmax(0, 1fr);
		grid-column: 1 / -1;
		padding: 0.25rem;
	}
	.deck,
	.slot {
		grid-row: 1;
	}
	.slot {
		position: relative;
		min-width: 0;
		min-height: 0;
	}
	.deck {
		position: relative;
		display: grid;
		min-width: 0;
		min-height: 0;
		place-items: end center;
		border: 2px solid var(--card-ground);
		border-radius: 0.6rem;
		background: var(--game-hedgerow) center / cover;
		padding-bottom: 0.25rem;
	}
	.deck span {
		border-radius: 99px;
		background: var(--hg-paper);
		padding: 0.05rem 0.45rem;
		color: var(--hg-ink);
		font-size: 0.8125rem;
		font-weight: 750;
	}
	.feeder {
		display: flex;
		min-width: 0;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.3rem;
		border: 2px solid var(--hg-wood);
		border-radius: 0.7rem;
		background: color-mix(in srgb, var(--hg-wood) 22%, var(--hg-paper));
	}
	.rolling > :global(*) {
		animation: throw 700ms cubic-bezier(0.3, 0.6, 0.4, 1.2);
	}
	.rolling > :global(:nth-child(even)) {
		animation-delay: 90ms;
	}
	@keyframes throw {
		from {
			opacity: 0;
			transform: translateY(-1.6rem) rotate(-190deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rolling > :global(*) {
			animation: none;
		}
	}
	.common:not(.wide) {
		padding: 0.12rem;
	}
	.common:not(.wide) .feeder {
		--die: 2.1rem;
		grid-area: 1 / 5 / auto / -1;
		gap: 0.15rem 0.3rem;
		border-width: 1.5px;
	}
	/* a phone: while you take dice they are as big as a thumb, over the path */
	.common:not(.wide) .feeder.taking {
		--die: 2.75rem;
		z-index: 2;
		grid-area: 1 / 2 / auto / -1;
	}
</style>
