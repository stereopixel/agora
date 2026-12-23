<!--
	Looking through the piles anyone may look through: each player's discards, newest first
	(D3.5, D14.1), and what is left in the supply of action cards (D1.1).
-->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import SheetTabs from '#lib/design/SheetTabs.svelte';
	import type { PublicView } from '#lib/engine/driftwake.js';
	import CardFace from '../CardFace.svelte';
	import { supplyRows } from '../explain.js';
	import type { PileTab } from './look.svelte.js';

	interface Props {
		/** The tab shown; null while closed. */
		tab: PileTab | null;
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
	}
	let { tab = $bindable(), pub, me, name }: Props = $props();
	const seats = $derived(
		pub.players.map((_, s) => s).sort((a, b) => Number(b === me) - Number(a === me))
	);
	const cards = $derived(typeof tab === 'number' ? [...pub.players[tab].discard].reverse() : []);
</script>

<Sheet
	bind:open={() => tab !== null, (v) => (tab = v ? tab : null)}
	size="l"
	title="Card piles"
	lead="Anyone may look through any discard pile."
>
	<div class="flex flex-col gap-3">
		<SheetTabs
			label="Whose discards"
			value={tab}
			onpick={(id) => (tab = id)}
			tabs={[
				...seats.map((s) => ({
					id: s as PileTab,
					label: s === me ? 'Yours' : name(s),
					count: pub.players[s].discard.length,
					seat: s
				})),
				{ id: 'supply' as PileTab, label: 'Supply' }
			]}
		/>
		{#if tab === 'supply'}
			<p class="text-sm text-ink-soft">
				Ship Parts and some crew add cards from here. When a kind runs out, nothing is added.
			</p>
			<ul class="cards" aria-label="The supply">
				{#each supplyRows(pub.supply) as r (r.face)}
					<li class="flex flex-col items-center gap-1">
						<div class="face"><CardFace face={r.face} /></div>
						<span class="text-sm tabular-nums"><b>{r.left}</b> of {r.of}</span>
					</li>
				{/each}
			</ul>
		{:else}
			<ul class="cards" aria-label="Discards, newest first">
				{#each cards as face, i (i)}<li class="face"><CardFace {face} /></li>{:else}
					<li class="col-span-full text-sm text-ink-soft">Nothing discarded yet.</li>
				{/each}
			</ul>
		{/if}
	</div>
</Sheet>

<style>
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(8.4rem, 46%), 1fr));
		gap: 0.6rem;
	}
	.face {
		width: 100%;
		aspect-ratio: 5 / 7;
	}
</style>
