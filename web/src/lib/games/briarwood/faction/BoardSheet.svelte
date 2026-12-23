<!-- The faction cards (two-sided), one at a time over the table, with a button for each player's. -->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import SheetTabs from '#lib/design/SheetTabs.svelte';
	import type { CardView, EdictAdd, PublicView } from '#lib/engine/briarwood.js';
	import { FACTION_SHORT } from '../data.js';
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
		title="Factions"
		class="bw-board-sheet"
	>
		<div class="mb-3">
			<SheetTabs
				label="Whose board"
				value={seat}
				onpick={(s) => (seat = s)}
				tabs={seated.map((o) => ({
					id: o.s,
					label: `${o.s === me ? 'You' : name(o.s)} · ${FACTION_SHORT[o.f]}`,
					seat: o.s
				}))}
			/>
		</div>
		<FactionBoard {pub} {seat} {me} {name} {pile} {edictPlan} />
	</Sheet>
{/if}
