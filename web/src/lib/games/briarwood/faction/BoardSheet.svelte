<!-- The faction cards (two-faced), one at a time over the table, with a button for each player's. -->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import type { CardView, EdictAdd, PublicView } from '#lib/engine/briarwood.js';
	import { FACTION_NAME, FACTION_SHORT } from '../data.js';
	import FactionBoard from './FactionBoard.svelte';

	let {
		pub,
		seat = $bindable(),
		me,
		name,
		pile,
		edictPlan
	}: {
		pub: PublicView;
		/** Whose board is open; null for none. */
		seat: number | null;
		me: number;
		name: (seat: number) => string;
		pile: CardView[];
		edictPlan: EdictAdd[];
	} = $props();

	const faction = $derived(seat === null ? null : pub.players[seat]?.faction);
	const seated = $derived(pub.players.flatMap((p, s) => (p.faction ? [{ s, f: p.faction }] : [])));
</script>

{#if seat !== null && faction}
	<Sheet
		bind:open={() => seat !== null, (v) => (seat = v ? seat : null)}
		title="Faction cards"
		lead="{seat === me ? 'Yours' : `${name(seat)}’s`}: {FACTION_NAME[
			faction
		]}. Play shows it now; Learn, how it works."
		class="bw-board-sheet plate"
	>
		<nav class="mb-2.5 flex flex-wrap gap-1.5" aria-label="Whose board">
			{#each seated as o (o.s)}
				<button
					type="button"
					class="who"
					style="--c: var(--seat-{o.s})"
					aria-pressed={o.s === seat}
					onclick={() => (seat = o.s)}
				>
					{o.s === me ? 'You' : name(o.s)} · {FACTION_SHORT[o.f]}
				</button>
			{/each}
		</nav>
		<FactionBoard {pub} {seat} {me} {name} {pile} {edictPlan} />
	</Sheet>
{/if}

<style>
	.who {
		min-height: 44px;
		border-radius: 999px;
		border: 1px solid var(--line-strong);
		padding: 0 0.85rem;
		font-size: 0.8rem;
		font-weight: 600;
		box-shadow: inset 4px 0 0 var(--c);
	}
	.who[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
</style>
