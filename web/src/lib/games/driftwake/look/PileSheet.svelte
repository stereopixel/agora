<!--
	Looking through the piles anyone may look through: each player's discards, newest first
	(D3.5, D14.1), and what is left in the supply of action cards (D1.1).
-->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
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
	variant="side"
	title="Card piles"
	lead="Anyone may look through any discard pile."
>
	<div class="flex flex-col gap-3">
		<div class="flex flex-wrap gap-1" role="tablist">
			{#each seats as s (s)}
				<button
					type="button"
					role="tab"
					aria-selected={tab === s}
					class="btn-secondary h-11 px-3 text-sm aria-selected:border-accent aria-selected:bg-accent/15"
					onclick={() => (tab = s)}
				>
					{s === me ? 'Yours' : name(s)} ({pub.players[s].discard.length})
				</button>
			{/each}
			<button
				type="button"
				role="tab"
				aria-selected={tab === 'supply'}
				class="btn-secondary h-11 px-3 text-sm aria-selected:border-accent aria-selected:bg-accent/15"
				onclick={() => (tab = 'supply')}
			>
				Supply
			</button>
		</div>
		{#if tab === 'supply'}
			<p class="text-sm text-ink-soft">
				Ship Parts and some crew add cards from here. When a kind runs out, nothing is added.
			</p>
			<ul class="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="The supply">
				{#each supplyRows(pub.supply) as r (r.face)}
					<li class="flex flex-col items-center gap-1">
						<div class="h-40 w-full"><CardFace face={r.face} /></div>
						<span class="text-sm tabular-nums"><b>{r.left}</b> of {r.of}</span>
					</li>
				{/each}
			</ul>
		{:else}
			<ul class="grid grid-cols-2 gap-2 sm:grid-cols-3" aria-label="Discards, newest first">
				{#each cards as face, i (i)}<li class="h-40"><CardFace {face} /></li>{:else}
					<li class="col-span-full text-sm text-ink-soft">Nothing discarded.</li>
				{/each}
			</ul>
		{/if}
	</div>
</Sheet>
