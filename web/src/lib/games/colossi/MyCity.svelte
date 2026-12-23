<!-- Your city: your colour and figures, the goods you make, your monument going up and everything
     you have built. -->
<script lang="ts">
	import Avatar from '#lib/design/Avatar.svelte';
	import YourColour from '#lib/design/table/YourColour.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { CityView } from '#lib/engine/colossi.js';
	import { monument, ownOnly, standing } from './data.js';
	import Figures from './Figures.svelte';
	import Goods from './Goods.svelte';
	import MonumentView from './MonumentView.svelte';
	import Slab from './Slab.svelte';

	interface Props {
		seat: number;
		city: CityView;
		avatar: string | null;
		score?: number;
		/** A phone: closer together, and slabs without names. */
		tight?: boolean;
		oncard: (id: number) => void;
	}
	let { seat, city, avatar, score, tight = false, oncard }: Props = $props();
	const built = $derived(standing(city));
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
		<YourColour {seat} />
		<span class="figs"><Figures {city} {score} size={tight ? 18 : 23} /></span>
	</header>
	<div class="body">
		<MonumentView {city} {seat} size={tight ? 15 : 19} />
		<div class="rest">
			<h3>{monument(city).name}</h3>
			<div class="makes" data-tut="my-goods">
				<span class="cap">You make</span>
				<Goods sets={city.sells} size={tight ? 20 : 25} />
				{#if own.length}
					<span class="cap">and for you alone</span><Goods sets={own} size={tight ? 20 : 25} />
				{/if}
			</div>
			<div class="slabs">
				{#each built as id (id)}<Slab {id} names={!tight} onopen={oncard} />{/each}
			</div>
		</div>
	</div>
</section>

<style>
	.mine {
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
		grid-template-columns: minmax(9.5rem, 34%) minmax(0, 1fr);
		gap: 0.6rem;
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
	.slabs {
		display: grid;
		align-content: start;
		grid-template-columns: repeat(auto-fill, minmax(7.4rem, 1fr));
		gap: 0.3rem;
	}
	.tight {
		gap: 0.3rem;
		padding: 0.35rem 0.4rem;
	}
	.tight .body {
		grid-template-columns: minmax(8.4rem, 40%) minmax(0, 1fr);
		gap: 0.4rem;
	}
	.tight h3,
	.tight .cap {
		display: none;
	}
	.tight .slabs {
		grid-template-columns: repeat(auto-fill, minmax(4rem, 1fr));
		gap: 0.2rem;
	}
</style>
