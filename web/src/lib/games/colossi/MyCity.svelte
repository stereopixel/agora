<!-- Your city: your colour and figures, the goods you make, your monument going up and everything
     you have built. -->
<script lang="ts">
	import Avatar from '#lib/design/Avatar.svelte';
	import YourColour from '#lib/design/table/YourColour.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { CityView, Play } from '#lib/engine/colossi.js';
	import { monument, ownOnly } from './data.js';
	import Figures from './Figures.svelte';
	import Goods from './Goods.svelte';
	import MonumentView from './MonumentView.svelte';
	import Buildings from './Buildings.svelte';

	import Played from './Played.svelte';

	interface Props {
		seat: number;
		city: CityView;
		avatar: string | null;
		score?: number;
		/** A phone: closer together, and slabs without names. */
		tight?: boolean;
		play?: { play: Play; age: number } | null;
		oncard: (id: number) => void;
		/** The city whole, with every stage in full. */
		onopen: () => void;
	}
	let { seat, city, avatar, score, tight = false, play = null, oncard, onopen }: Props = $props();
	let h = $state(0);
	/** The monument's width: its painting is 3 by 4, and never cropped. */
	const wide = $derived(h ? Math.max(tight ? 134 : 150, Math.round(h * 0.75)) : 150);
	const own = $derived(ownOnly(city));
</script>

<section
	class="mine"
	class:tight
	style:--c={seatVar(seat)}
	data-mat-seat={seat}
	data-mine
	data-tut="my-city"
	aria-label="Your city"
>
	<header>
		<span class="face"><Avatar code={avatar} name="You" size={tight ? 28 : 36} /></span>
		<b class="you">You</b>
		<span class="colour"><YourColour {seat} /></span>
		<span class="figs"><Figures {city} {score} size={tight ? 18 : 23} /></span>
	</header>
	<div class="body" bind:clientHeight={h} style:--mon="{wide}px">
		<button class="monument-button" onclick={onopen} aria-label="{monument(city).name}, up close">
			<MonumentView {city} {seat} size={tight ? 15 : 19} beside={!tight} />
		</button>
		<div class="rest">
			<h3>{monument(city).name}</h3>
			<div class="makes" data-tut="my-goods">
				<span class="cap">You make</span>
				<Goods sets={city.sells} size={tight ? 20 : 25} />
				{#if own.length}
					<span class="cap">and for you alone</span><Goods sets={own} size={tight ? 20 : 25} />
				{/if}
			</div>
			<Buildings {city} from={tight ? 'names' : 'pictures'} {oncard} />
		</div>
	</div>
	{#if play}<Played {...play} shape="card" />{/if}
</section>

<style>
	.mine {
		position: relative;
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		gap: 0.45rem;
		border: 3px solid var(--c);
		border-radius: var(--ui-radius-panel);
		background: color-mix(in srgb, var(--c) 9%, var(--surface));
		padding: 0.5rem 0.6rem;
	}
	header {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.face {
		display: inline-flex;
		border-radius: 0.55rem;
		box-shadow: 0 0 0 2.5px var(--c);
	}
	.you {
		font: 800 1.2rem/1 var(--font-brand);
	}
	.figs {
		margin-left: auto;
		font-size: 1.1rem;
	}
	.body {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-template-columns: calc(var(--mon) + clamp(9.2rem, 11vw, 11rem)) minmax(0, 1fr);
		gap: 0.7rem;
	}
	.monument-button {
		display: grid;
		min-height: 0;
		border-radius: 0.6rem;
		text-align: left;
	}
	.monument-button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.rest {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		gap: 0.4rem;
	}
	h3 {
		font: 750 1rem/1.15 var(--font-brand);
	}
	.makes {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.5rem;
	}
	.cap {
		color: var(--ink-soft);
		font-size: 0.8125rem;
	}
	.tight {
		gap: 0.3rem;
		padding: 0.35rem 0.4rem;
	}
	.tight .body {
		grid-template-columns: var(--mon) minmax(0, 1fr);
		gap: 0.4rem;
	}
	.tight h3,
	.tight .cap {
		display: none;
	}
	@media (max-height: 540px) and (min-aspect-ratio: 4/3) {
		.colour {
			display: none;
		}
	}
</style>
