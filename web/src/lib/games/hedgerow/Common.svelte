<!-- What everyone shares, over the reserve, in three panels: the bird tray (the deck and three birds),
     the birdfeeder and the round goals (on a phone these are a tab of your side). -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Face, PublicView } from '#lib/engine/hedgerow.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import { cssUrl, useArt } from '#lib/skins/art.js';
	import BirdCard from './BirdCard.svelte';
	import { bird, RULES } from './data.js';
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
		/** Opens the discard pile, which lies face up. */
		onpile: () => void;
		goals?: Snippet;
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
		onpile,
		goals
	}: Props = $props();
	const art = useArt('hedgerow');
	const out = $derived(RULES.dice - pub.tray.length);
</script>

<div class="common" class:wide class:taking={marks.dice}>
	<section class="box tray" aria-label="Bird tray">
		{#if wide}
			<h3>
				Bird tray
				{#if pub.discards.length}
					<button class="pile num" onclick={onpile} data-discards>
						{pub.discards.length} discarded
					</button>
				{/if}
			</h3>
		{/if}
		<div class="cards">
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
				<div class="slot" data-path={slot} data-tut="path:{slot}">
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
		</div>
	</section>
	<section class="box feeder" data-feeder data-tut="feeder" aria-label="Birdfeeder">
		{#if wide}<h3>Birdfeeder</h3>{/if}
		<div class="dice" class:rolling aria-label="{pub.tray.length} dice in it">
			{#each pub.tray as face, i (i)}
				<Die
					{face}
					lit={marks.dice}
					on={either && face === 'either'}
					onclick={marks.dice ? () => ondie(face) : undefined}
				/>
			{/each}
		</div>
		{#if wide}<p class="num">{out ? `${out} of ${RULES.dice} taken` : 'All in'}</p>{/if}
	</section>
	{@render goals?.()}
</div>

<style>
	.common {
		display: grid;
		min-height: 0;
		grid-template-columns: minmax(0, 3.5fr) minmax(0, 0.7fr) minmax(0, 1.5fr);
		gap: 0.45rem;
	}
	.box {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		border: 2px solid var(--hg-ink);
		border-radius: 0.7rem;
		background: var(--hg-paper);
		padding: 0.1rem 0.3rem 0.3rem;
		color: var(--hg-ink);
	}
	h3 {
		display: flex;
		height: 1.2rem;
		flex: none;
		align-items: center;
		justify-content: space-between;
		font: 800 0.875rem/1 var(--font-brand);
	}
	.pile {
		border-radius: 0.35rem;
		padding: 0.2rem 0.35rem;
		font: 650 0.8125rem/1 var(--font-sans);
		text-decoration: underline;
		text-underline-offset: 0.15em;
	}
	.pile:hover {
		background: var(--hg-now);
	}
	.cards {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-template-columns: minmax(0, 0.5fr) repeat(3, minmax(0, 1fr));
		grid-template-rows: minmax(0, 1fr);
		gap: 0.35rem;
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
		border-color: var(--hg-wood);
		background: color-mix(in srgb, var(--hg-wood) 20%, var(--hg-paper));
	}
	.dice {
		display: flex;
		min-height: 0;
		flex: 1;
		flex-wrap: wrap;
		align-content: center;
		justify-content: center;
		gap: 0.3rem;
	}
	.wide .dice {
		--die: clamp(1.9rem, 2.6vw, 2.75rem);
	}
	p {
		font-size: 0.8125rem;
		font-weight: 650;
		line-height: 1.1;
		text-align: center;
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
	/* a phone: a strip, its panels told apart by their grounds */
	.common:not(.wide) {
		position: relative;
		grid-template-columns: minmax(0, 2.1fr) minmax(0, 1fr);
		gap: 0.2rem;
	}
	.common:not(.wide) .box {
		border-width: 1.5px;
		padding: 0.15rem;
	}
	.common:not(.wide) .cards {
		grid-template-columns: 2.75rem repeat(3, minmax(0, 1fr));
		gap: 0.2rem;
	}
	.common:not(.wide) .dice {
		--die: 1.95rem;
		gap: 0.15rem 0.25rem;
	}
	/* a phone: while you take dice they are as big as a thumb, over the birds */
	.common:not(.wide).taking .feeder {
		position: absolute;
		z-index: 2;
		inset: 0 0 0 18%;
	}
	.common:not(.wide).taking .dice {
		--die: 2.75rem;
	}
</style>
