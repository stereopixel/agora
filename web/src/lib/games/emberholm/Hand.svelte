<!--
	Your hand: every good as its painted card with how many you hold, then your development (or
	Ashfleet's progress) cards. On a 7 the goods are what you tap to give up. A card you can play
	wears the marching edge; tapping any card opens it, with all it does written on it
	(`ReadCards`).
-->
<script lang="ts">
	import GameCard from '#lib/design/GameCard.svelte';
	import ActMark from '#lib/design/ActMark.svelte';
	import type { Change } from './ChangePip.svelte';
	import type { Counts } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import GoodCard from './GoodCard.svelte';
	import { paint } from './paint.js';
	import { aGood } from './table.logic.js';

	export interface HeldCard {
		id: number;
		/** Its picture's name in `cards/`. */
		art: string;
		name: string;
		/** You can play it now. */
		play: boolean;
		fresh?: boolean;
		tut?: string;
		onopen?: () => void;
	}
	interface Props {
		goods: number;
		have: Counts;
		/** Cards still to give up on a 7 (0: none), and those picked so far. */
		owe: number;
		discarding: Counts;
		busy: boolean;
		ondiscard: (r: number) => void;
		change: (r: number) => Change | null;
		lit: (r: number) => { seat: number; text: string } | null;
		cards: HeldCard[];
		cardsLabel: string;
		/** The most of those cards you may keep (Ashfleet's progress cards). */
		cardsMax?: number | null;
	}
	let {
		goods,
		have,
		owe,
		discarding,
		busy,
		ondiscard,
		change,
		lit,
		cards,
		cardsLabel,
		cardsMax = null
	}: Props = $props();
	const over = $derived(cardsMax !== null && cards.length > cardsMax);
	const art = useArt('emberholm');
	const wide = $derived(goods > 5);
</script>

<div data-tut="hand">
	<ul class="cards" class:eight={wide} aria-label="Your resources" data-goods>
		{#each Array(goods) as _, r (r)}
			<li data-good={r}>
				{#if owe}
					<button
						class="tap"
						aria-label="Discard {aGood(r)} ({discarding[r]} picked of {have[r]})"
						disabled={busy || have[r] === 0}
						onclick={() => ondiscard(r)}
					>
						<GoodCard {r} n={have[r]} off={!have[r]} />
						{#if have[r]}<ActMark radius={12} />{/if}
						{#if discarding[r]}<span class="drop num">−{discarding[r]}</span>{/if}
					</button>
				{:else}
					<GoodCard {r} n={have[r]} off={!have[r]} change={change(r)} lit={lit(r)} />
				{/if}
			</li>
		{/each}
	</ul>
	{#if cards.length || cardsMax !== null}
		<p class="sub">
			{cardsLabel}
			<span class="num" class:over>
				{cards.length}{cardsMax === null ? '' : ` / ${cardsMax} max`}
			</span>
		</p>
	{/if}
	{#if cards.length}
		<ul class="cards" class:eight={wide} aria-label={cardsLabel} data-dev-hand>
			{#each cards as c (c.id)}
				<li class:dealt={c.fresh}>
					<button
						class="tap"
						data-tut={c.tut}
						aria-label="{c.name}: open card{c.play ? ' (playable now)' : ''}{c.fresh
							? ' (bought this turn)'
							: ''}"
						disabled={!c.onopen}
						onclick={c.onopen}
					>
						<GameCard fill art={paint.card2x(art(), c.art)} pos="50% 45%" name={c.name} />
						{#if c.fresh}<b class="new">New</b>{/if}
						{#if c.play}<ActMark radius={12} still />{/if}
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.cards {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0.4rem;
	}
	.cards.eight {
		grid-template-columns: repeat(4, minmax(0, 1fr));
	}
	li {
		position: relative;
		min-width: 0;
		aspect-ratio: 2 / 3;
	}
	/* a phone: shorter, so your cards show under them */
	@media (max-width: 767px) {
		li {
			aspect-ratio: 5 / 4;
		}
	}
	.eight li {
		aspect-ratio: 4 / 3;
	}
	.tap {
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.7rem;
	}
	.new {
		position: absolute;
		bottom: 0.3rem;
		left: 50%;
		border-radius: 0.3rem;
		background: var(--surface);
		padding: 0 0.35rem;
		color: var(--ink);
		font-size: 0.7rem;
		translate: -50% 0;
	}
	.drop {
		position: absolute;
		z-index: 2;
		bottom: -0.3rem;
		left: -0.25rem;
		border-radius: 99px;
		background: var(--danger);
		padding: 0 0.4rem;
		color: var(--danger-ink);
		font-size: 0.85rem;
		font-weight: 750;
	}
	.sub .over {
		border-radius: 0.3rem;
		background: var(--danger);
		padding: 0.05rem 0.35rem;
		color: var(--danger-ink);
	}
	.sub {
		margin: 0.55rem 0 0.35rem;
		border-top: 1px solid var(--line);
		padding-top: 0.45rem;
		color: var(--ink-soft);
		font-family: var(--font-mono);
		font-size: 0.6875rem;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}
	/* a card bought this turn is dealt into the row (where its flight lands) */
	@media (prefers-reduced-motion: no-preference) {
		.dealt {
			animation: dealt 0.5s cubic-bezier(0.3, 1.5, 0.5, 1) both;
		}
	}
	@keyframes dealt {
		from {
			opacity: 0;
			transform: translateY(-0.5rem) scale(0.7);
		}
	}
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		li {
			aspect-ratio: 4 / 5;
		}
		.eight li {
			aspect-ratio: 3 / 2;
		}
		.sub {
			margin: 0.35rem 0 0.2rem;
			padding-top: 0.25rem;
		}
	}
</style>
