<!--
	Driftwake's board: the eight jobs on the Board, the job being negotiated or flown (who is in,
	their peril dice, what they played, who holds the floor, what is still needed), and the Yard
	(six modules, three crew, the hired hands with two players or alone). It fills the board's box
	and scrolls inside it on small screens; nothing in it changes the box's size.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/driftwake.js';
	import type { Reading } from '../ReadSheet.svelte';
	import JobNow from './JobNow.svelte';
	import Jobs from './Jobs.svelte';
	import Yard from './Yard.svelte';

	interface Props {
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		/** Board slots that can be tapped now, and the one picked. */
		jobs?: Set<number>;
		job?: number | null;
		onjob?: (slot: number) => void;
		/** Yard slots that can be tapped (buy or swap), and the one picked. */
		yard?: Set<number>;
		yardPick?: number | null;
		onyard?: (slot: number) => void;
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
		jobs = new Set(),
		job: picked = null,
		onjob,
		yard = new Set(),
		yardPick = null,
		onyard,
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
	class:shopping={pub.phase === 'buying' && pub.captain === me}
>
	<Jobs {pub} {jobs} {picked} {onjob} {onread} />
	<JobNow {pub} {me} {name} {rolling} {onread} />
	<Yard
		{pub}
		{yard}
		{yardPick}
		{onyard}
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
	/* The cards grow with the stage (`cqh` of the box the table puts the board in). */
	.board {
		container: board / inline-size;
		min-height: 100%;
		justify-content: safe center;
		color: var(--on-table);
	}
	/* While a job is negotiated or flown it leads (phones see it without scrolling). */
	.board.busy :global(.now) {
		order: -1;
	}
	/* and your own buying brings the Yard up there */
	@container board (max-width: 27.99rem) {
		.shopping :global(.yard) {
			order: -1;
		}
	}
</style>
