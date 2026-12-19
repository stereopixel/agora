<!--
	Driftwake's board: the eight contracts on the Dispatch, the contract being negotiated or flown (who is in,
	their hazard dice, what they played, who holds the floor, what is still needed), and the Armory
	(six shipParts, three crew, the hired hands with two players or alone). It fills the board's box
	and scrolls inside it on small screens; nothing in it changes the box's size.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/driftwake.js';
	import type { Reading } from '../ReadSheet.svelte';
	import ContractNow from './ContractNow.svelte';
	import Contracts from './Contracts.svelte';
	import Armory from './Armory.svelte';

	interface Props {
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		/** Board slots that can be tapped now, and the one picked. */
		contracts?: Set<number>;
		contract?: number | null;
		oncontract?: (slot: number) => void;
		/** Armory slots that can be tapped (buy or swap), and the one picked. */
		armory?: Set<number>;
		armoryPick?: number | null;
		onarmory?: (slot: number) => void;
		crew?: Set<number>;
		crewPick?: number | null;
		oncrew?: (card: number) => void;
		merc?: Set<number>;
		mercPick?: number | null;
		onmerc?: (card: number) => void;
		/** The seat whose dice are still tumbling in the roll beat: shown blank. */
		rolling?: number | null;
		onread: (reading: Reading) => void;
		onpiles: () => void;
	}
	let {
		pub,
		me,
		name,
		contracts = new Set(),
		contract: picked = null,
		oncontract,
		armory = new Set(),
		armoryPick = null,
		onarmory,
		crew = new Set(),
		crewPick = null,
		oncrew,
		merc = new Set(),
		mercPick = null,
		onmerc,
		rolling = null,
		onread,
		onpiles
	}: Props = $props();
</script>

<div
	class="board flex flex-col gap-2 p-2 sm:p-3"
	class:busy={!!pub.run || pub.negotiating !== null}
	class:shopping={pub.phase === 'buying' && pub.missionLeader === me}
>
	<Contracts {pub} {contracts} {picked} {oncontract} {onread} />
	<ContractNow {pub} {me} {name} {rolling} {onread} />
	<Armory
		{pub}
		{armory}
		{armoryPick}
		{onarmory}
		{crew}
		{crewPick}
		{oncrew}
		{merc}
		{mercPick}
		{onmerc}
		{onread}
		{onpiles}
	/>
</div>

<style>
	/* Centered board sized from the constant stage box so cards keep both ratio and size all game. */
	.board {
		container: board / inline-size;
		width: 100%;
		max-width: 132rem;
		min-height: 100%;
		margin-inline: auto;
		justify-content: safe center;
		color: var(--on-table);
	}
	@container stage (min-width: 40rem) {
		.board {
			max-width: min(132rem, max(40rem, calc((100cqh - 20.875rem) * 1.23)));
		}
	}
	@container stage (min-width: 40rem) and (min-height: 902px) {
		.board {
			max-width: min(132rem, max(40rem, calc((100cqh - 24.375rem) * 1.22)));
		}
	}
	/* While a contract is negotiated or flown it leads (phones see it without scrolling). */
	.board.busy :global(.now) {
		order: -1;
	}
	/* and your own buying brings the Armory up there */
	@container board (max-width: 27.99rem) {
		.shopping :global(.armory) {
			order: -1;
		}
	}
</style>
