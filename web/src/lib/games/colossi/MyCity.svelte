<!-- Your city: a low banner with your monument and figures over its stages side by side, and everything
     you have built beside them (under them on a phone). -->
<script lang="ts">
	import Avatar from '#lib/design/Avatar.svelte';
	import YourColour from '#lib/design/table/YourColour.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { CityView, Play } from '#lib/engine/colossi.js';
	import { useArt } from '#lib/skins/art.js';
	import { board, monument, ownOnly } from './data.js';
	import Figures from './Figures.svelte';
	import Goods from './Goods.svelte';
	import { paint } from './paint.js';
	import Buildings from './Buildings.svelte';
	import Played from './Played.svelte';
	import StageBand from './StageBand.svelte';
	import Tally from './Tally.svelte';

	interface Props {
		seat: number;
		city: CityView;
		avatar: string | null;
		/** A phone: closer together, and slabs without names. */
		tight?: boolean;
		play?: { play: Play; age: number } | null;
		/** Raise the next stage with the picked card. */
		onraise?: () => void;
		oncard: (id: number) => void;
		/** The city whole, with the painting in full. */
		onopen: () => void;
	}
	let { seat, city, avatar, tight = false, play = null, onraise, oncard, onopen }: Props = $props();
	const art = useArt('colossi');
	const own = $derived(ownOnly(city));
</script>

{#snippet makes()}
	<div class="makes" data-tut="my-goods">
		<span class="cap">You make</span>
		<Goods sets={city.sells} size={tight ? 18 : 23} />
		{#if own.length}
			<span class="cap">and for you alone</span><Goods sets={own} size={tight ? 18 : 23} />
		{/if}
	</div>
{/snippet}

<section
	class="mine"
	class:tight
	style:--c={seatVar(seat)}
	style:--on-c={seatVar(seat, 'on')}
	data-mat-seat={seat}
	data-mine
	data-tut="my-city"
	aria-label="Your city"
>
	<div class="monument">
		<header>
			{#if tight}<span class="face"><Avatar code={avatar} name="You" size={26} /></span>
			{:else}
				<button class="picture" onclick={onopen} aria-label="{monument(city).name}, up close">
					<img src={paint.monument(city.monument, city.side, art())} alt="" draggable="false" />
				</button>
			{/if}
			<div class="id">
				<span class="you">
					{#if !tight}<span class="face"><Avatar code={avatar} name="You" size={24} /></span>{/if}
					<b>You</b><span class="colour"><YourColour {seat} /></span>
				</span>
				{#if !tight}<h3>{monument(city).name}</h3>
					{@render makes()}{/if}
			</div>
			<span class="figs"><Figures {city} size={tight ? 18 : 23} /></span>
		</header>
		<div class="stages">
			{#each board(city) as _, i (i)}
				<StageBand
					{city}
					{seat}
					{i}
					{tight}
					onraise={i === city.stages ? onraise : undefined}
					{onopen}
				/>
			{/each}
		</div>
	</div>
	<div class="built">
		{#if tight}{@render makes()}
		{:else}<span class="title">
				<h3>Your buildings</h3>
				<Tally {city} all size={18} />
			</span>{/if}
		<Buildings {city} from={tight ? 'names' : 'pictures'} {oncard} />
	</div>
	{#if play && tight}<Played {...play} shape="card" />{/if}
</section>

<style>
	.mine {
		position: relative;
		display: grid;
		min-width: 0;
		min-height: 0;
		grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
		gap: 0.5rem;
	}
	.monument,
	.built {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		gap: 0.5rem;
		border: 3px solid var(--c);
		border-radius: var(--ui-radius-panel);
		background: color-mix(in srgb, var(--c) 9%, var(--surface));
		padding: 0.5rem 0.6rem;
	}
	.built {
		border: 2px solid var(--line-strong);
		background: var(--surface);
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.7rem;
	}
	.picture {
		overflow: hidden;
		width: clamp(6rem, 11vw, 9.5rem);
		height: clamp(4.6rem, 11dvh, 6.5rem);
		flex: none;
		border-radius: 0.6rem;
	}
	.picture img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 30%;
	}
	.picture:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.id {
		display: grid;
		min-width: 0;
		flex: 1;
		gap: 0.2rem;
	}
	.you {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		font: 800 1.05rem/1 var(--font-brand);
	}
	.face {
		display: inline-flex;
		border-radius: 0.45rem;
		box-shadow: 0 0 0 2px var(--c);
	}
	.figs {
		flex: none;
		align-self: flex-start;
		font-size: 1.1rem;
	}
	h3 {
		font: 750 1.15rem/1.15 var(--font-brand);
	}
	.makes {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.5rem;
	}
	.cap {
		color: var(--ink-soft);
		font-size: 0.8125rem;
	}
	.stages {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-auto-columns: minmax(0, 1fr);
		grid-auto-flow: column;
		gap: 0.5rem;
	}
	.title {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}
	.title h3 {
		font-size: 1rem;
	}
	/* a phone: one card, the buildings under the stages */
	.tight {
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr) auto;
		gap: 0.3rem;
		border: 3px solid var(--c);
		border-radius: var(--ui-radius-panel);
		background: color-mix(in srgb, var(--c) 9%, var(--surface));
		padding: 0.3rem 0.4rem;
	}
	.tight .monument,
	.tight .built {
		border: 0;
		background: none;
		gap: 0.3rem;
		padding: 0;
	}
	.tight .built {
		height: 4.9rem;
	}
	.tight .stages {
		gap: 0.3rem;
	}
	.tight .cap {
		display: none;
	}
	@media (max-height: 540px) and (min-aspect-ratio: 4/3) {
		.colour {
			display: none;
		}
		.tight .built {
			height: 3.6rem;
			gap: 0.1rem;
		}
	}
</style>
