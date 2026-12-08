<!--
	What the faction or character being picked is, before it is taken: its card, and for a faction
	its whole board, to read.
-->
<script lang="ts">
	import ConfirmCard from '#lib/design/ConfirmCard.svelte';
	import Sheet from '#lib/design/Sheet.svelte';
	import { FACTION_NAME } from '../data.js';
	import FactionBoard from '../faction/FactionBoard.svelte';
	import type { Planner } from '../turn/planner.svelte.js';

	let { p, name }: { p: Planner; name: (seat: number) => string } = $props();
	const faction = $derived(p.draft?.type === 'pick' ? p.draft.faction : null);
	/** The table as it would be with you in that seat. */
	const preview = $derived(
		faction && p.pub
			? {
					...p.pub,
					players: p.pub.players.map((x, s) => (s === p.me ? { ...x, faction } : x))
				}
			: null
	);
	let reading = $state(false);
</script>

{#if p.move}
	<div class="flex w-full flex-col gap-2">
		<ConfirmCard move={p.move} roomy />
		{#if faction}
			<button
				type="button"
				class="btn-secondary h-11 min-h-11 w-full shrink-0"
				onclick={() => (reading = true)}
			>
				Read the whole {FACTION_NAME[faction]} board
			</button>
		{/if}
	</div>
{/if}

{#if reading && faction && preview}
	<Sheet bind:open={reading} title={FACTION_NAME[faction]} class="bw-board-sheet">
		<FactionBoard pub={preview} seat={p.me} me={p.me} {name} pile={[]} edictPlan={[]} />
	</Sheet>
{/if}
