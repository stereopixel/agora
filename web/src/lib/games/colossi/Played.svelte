<!-- What a player just did, shown at their city while everyone's cards are up: the building in full, or
     the back of the card they buried or sold. `shape`: how much room their place has. -->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { litStyle } from '#lib/design/table/seats.js';
	import type { Play } from '#lib/engine/colossi.js';
	import { useArt } from '#lib/skins/art.js';
	import BuildingCard from './BuildingCard.svelte';
	import { building } from './data.js';
	import Mark from './Mark.svelte';
	import { paint } from './paint.js';
	import type { CoSymbol } from './symbols.js';

	interface Props {
		play: Play;
		age: number;
		shape: 'dot' | 'cell' | 'card' | 'drop';
	}
	let { play, age, shape }: Props = $props();
	const art = useArt('colossi');
	/** The card in full. */
	const whole = $derived(shape === 'card' || shape === 'drop');
	const d = $derived(play.deed);
	const what = $derived(
		d.type === 'built'
			? building(d.building).name
			: d.type === 'raised'
				? `Stage ${d.stage + 1}`
				: 'Sold a card'
	);
	const how = $derived(d.type === 'built' && d.means !== 'paid' ? 'Free' : '');
	const mark = $derived<CoSymbol>(
		d.type === 'raised'
			? 'stage'
			: d.type === 'sold'
				? 'coin'
				: how
					? 'chain'
					: building(d.building).family
	);
</script>

<div class="played {shape}" style={litStyle(play.seat)} data-played={play.seat} {@attach paced}>
	{#if whole}
		<div class="face">
			{#if d.type === 'built'}<BuildingCard id={d.building} />
			{:else}<img class="back" src={paint.back(age, art())} alt="" />{/if}
		</div>
	{:else}
		<img
			class="thumb"
			src={d.type === 'built' ? paint.building(d.building, art()) : paint.back(age, art())}
			alt=""
		/>
	{/if}
	{#if shape === 'dot'}<Mark of={mark} size={26} label={what} />
	{:else if !whole || d.type !== 'built' || how}
		<span class="pop-tag what">
			<Mark of={mark} size={18} label="" />
			<b>{whole && how ? how : what}</b>
		</span>
	{/if}
</div>

<style>
	.played {
		position: absolute;
		z-index: 4;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		overflow: hidden;
		border-radius: inherit;
		background: var(--surface);
		padding: 0.25rem;
		animation: in 200ms ease-out backwards;
	}
	/* over a whole city, which stays to be seen behind it */
	.card {
		flex-direction: column;
		background: color-mix(in srgb, var(--surface) 62%, transparent);
		padding: 0.5rem;
	}
	/* down from an opponent's card in the top row, over your city */
	.drop {
		inset: calc(100% + 0.35rem) 0 auto;
		overflow: visible;
		flex-direction: column;
		justify-content: flex-start;
		background: none;
		padding: 0;
		animation-name: drop;
	}
	.drop .face {
		width: min(11rem, 100%);
		height: clamp(13rem, 31dvh, 15.5rem);
		flex: none;
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-1rem);
		}
	}
	.face {
		display: grid;
		width: min(11rem, 92%);
		min-height: 0;
		flex: 0 1 15.5rem;
		animation: turn 340ms cubic-bezier(0.3, 0.7, 0.3, 1.2) backwards;
	}
	.back {
		height: 100%;
		min-height: 0;
		aspect-ratio: 5 / 7;
		margin-inline: auto;
		border: 3px solid var(--card-ground);
		border-radius: 0.8rem;
		object-fit: cover;
	}
	.thumb {
		width: 2.1rem;
		height: 2.5rem;
		flex: none;
		border-radius: 0.35rem;
		object-fit: cover;
		animation: turn 340ms cubic-bezier(0.3, 0.7, 0.3, 1.2) backwards;
	}
	.cell .thumb {
		width: 3.2rem;
		height: 4.2rem;
	}
	.what {
		display: inline-flex;
		min-width: 0;
		align-items: center;
		gap: 0.25rem;
		padding: 0.25rem 0.7rem;
		font-size: 0.95rem;
		line-height: 1.1;
		white-space: normal;
	}
	b {
		min-width: 0;
		overflow-wrap: anywhere;
	}
	@keyframes in {
		from {
			opacity: 0;
		}
	}
	@keyframes turn {
		from {
			transform: perspective(40rem) rotateY(-90deg);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.played,
		.face,
		.thumb {
			animation: none;
		}
	}
</style>
