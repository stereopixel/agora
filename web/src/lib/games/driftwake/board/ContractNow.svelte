<!--
	The contract now: who is in, their hazard dice, what they played, who holds the floor and what is
	still needed; the terms on the table while it is negotiated; else whose turn it is.
-->
<script lang="ts">
	import SeatMark from '#lib/design/SeatMark.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import type { PublicView, Shown } from '#lib/engine/driftwake.js';
	import CardFace from '../CardFace.svelte';
	import Glyph from '../Glyph.svelte';
	import HazardDie from '../HazardDie.svelte';
	import type { Reading } from '../ReadSheet.svelte';
	import { REQS, REQ_NAME, faceName, contract } from '../data.js';
	import { REQ_HELP, WORK_HELP, shareHelp } from '../explain.js';
	import { shareText } from '../plan.js';

	interface Props {
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		/** The seat whose dice are still tumbling in the roll beat: shown blank. */
		rolling: number | null;
		onread: (reading: Reading) => void;
	}
	let { pub, me, name, rolling, onread }: Props = $props();
	const run = $derived(pub.run);
	const solo = $derived(pub.mode === 'solo');
	const share = (seat: number) => run?.shares.find((s) => s.seat === seat);
	/** Who holds the floor while the contract is flown (none once it is over). */
	const floor = $derived(pub.phase === 'execute' && run?.stage === 'play' ? run.floor : null);
</script>

<section class="now order-0 rounded-lg p-2" aria-label="The contract now" aria-live="polite">
	{#if run}
		{@const j = contract(run.contract)}
		<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
			<h3 class="text-sm font-semibold">{j.name}</h3>
			<span class="flex flex-wrap gap-1 text-xs" aria-label="Still needed">
				{#each REQS as r, i (r)}
					{#if j.need[i] > 0 || run.count[i] > 0}
						<span
							class="need"
							class:met={run.left[i] === 0}
							style:--tone="var(--dw-{r})"
							{@attach tooltip(REQ_HELP[r])}
						>
							<Glyph name={r} size={13} />
							<span class="tabular-nums">{run.left[i] === 0 ? '✓' : `${run.left[i]} more`}</span>
							<span class="sr-only">{REQ_NAME[r]}</span>
						</span>
					{/if}
				{/each}
			</span>
			{#if pub.phase === 'rewards' && pub.success !== null}
				<span class="result text-xs font-semibold" class:ok={pub.success}>
					{pub.success ? 'Done' : 'Failed'}
				</span>
			{/if}
		</div>
		<ul class="mt-2 grid gap-1.5 xl:grid-cols-2">
			{#each run.work as w (w.seat)}
				{@const sh = share(w.seat)}
				<li
					class="seatrow flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md px-1.5 py-1"
					class:floor={floor === w.seat}
				>
					<SeatMark seat={w.seat} size={12} />
					<span class="min-w-0 truncate text-sm font-medium">
						{w.seat === me ? 'You' : name(w.seat)}
					</span>
					{#if floor === w.seat}
						<span class="floortag" {@attach tooltip(WORK_HELP.floor)}>has the floor</span>
					{:else if w.passed}
						<span class="soft text-xs">done</span>
					{:else if run.stage === 'ready' && !w.ready}
						<span class="soft text-xs">getting ready</span>
					{/if}
					<span class="soft text-xs" {@attach tooltip(sh ? shareHelp(sh) : null)}>
						{sh ? shareText(sh) : ''}
					</span>
					<span class="ml-auto flex items-center gap-1">
						{#each w.dice as d, i (i)}
							<HazardDie face={d.face} negated={d.negated} size={20} rolling={rolling === w.seat} />
						{/each}
						{#if w.dice.length || w.hazard}
							<span class="hazard text-xs tabular-nums" {@attach tooltip(WORK_HELP.hazard)}>
								{Math.max(0, w.hazard - w.blocks)} hazard
							</span>
						{/if}
						<span class="soft text-xs tabular-nums" {@attach tooltip(WORK_HELP.actions)}>
							{w.actions} act.
						</span>
					</span>
					{#if pub.players[w.seat].play.length}
						<span class="flex w-full flex-wrap gap-1" aria-label="Played">
							{#each pub.players[w.seat].play as c (c.card)}
								<button
									type="button"
									class="played min-h-11 w-28 cursor-pointer text-left sm:min-h-8"
									aria-label="Read {faceName(c.face)}"
									onclick={() => onread({ face: c.face })}
								>
									<CardFace face={c.face} small />
								</button>
							{/each}
						</span>
					{/if}
				</li>
			{/each}
		</ul>
		{#if run.peek.length}
			<p class="mt-2 text-xs">
				Looking at: {run.peek.map((c: Shown) => faceName(c.face)).join(', ')}
			</p>
		{/if}
	{:else if pub.negotiating !== null && pub.board[pub.negotiating] !== null}
		{@const j = contract(pub.board[pub.negotiating]!)}
		<h3 class="text-sm font-semibold">Terms for {j.name}</h3>
		{#if pub.proposals.length}
			<ul class="mt-1.5 grid gap-1.5">
				{#each pub.proposals as p (p.id)}
					<li class="seatrow rounded-md px-1.5 py-1 text-sm">
						<span class="soft text-xs">
							{p.from === me ? 'You propose' : `${name(p.from)} proposes`}
						</span>
						<ul class="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
							{#each p.shares as s (s.seat)}
								<li class="flex items-center gap-1">
									<SeatMark seat={s.seat} size={10} />
									<span class="font-medium">{s.seat === me ? 'You' : name(s.seat)}</span>
									<span class="soft">{shareText(s)}</span>
									<span aria-label={p.accepted.includes(s.seat) ? 'agreed' : 'not yet'}>
										{p.accepted.includes(s.seat) ? '✓' : '○'}
									</span>
								</li>
							{/each}
						</ul>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="soft mt-1 text-xs">No terms on the table yet. Anyone may propose.</p>
		{/if}
	{:else}
		<p class="text-sm">
			{#if pub.phase === 'over'}
				The game is over.
			{:else}
				<SeatMark seat={pub.missionLeader} size={10} />
				{pub.missionLeader === me ? 'You are' : `${name(pub.missionLeader)} is`} Mission Leader{solo
					? ` · round ${pub.turn} of 10`
					: ` · turn ${pub.turn}`}.
			{/if}
		</p>
	{/if}
</section>

<style>
	.now {
		background: var(--dw-panel);
		border: 1px solid var(--dw-line);
		/* one slot of one height: terms and a contract in flight scroll inside it */
		flex: none;
		min-height: 7.5rem;
	}
	@media (min-width: 640px) {
		.now {
			height: 7.5rem;
			overflow-y: auto;
		}
	}
	.seatrow {
		background: color-mix(in srgb, var(--dw-space) 55%, transparent);
	}
	/* a card just played drops into its row */
	.played {
		animation: arrive 0.45s ease-out;
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(-0.6rem) scale(1.12);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.played {
			animation: none;
		}
	}
	.seatrow.floor {
		box-shadow: inset 3px 0 0 var(--accent);
	}
	.floortag {
		font-size: 0.7rem;
		font-weight: 600;
		padding: 0 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--accent);
		color: var(--on-table);
	}
	.need {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		padding: 0 0.4rem;
		border-radius: 999px;
		border: 1px solid var(--tone);
		color: var(--on-table);
	}
	.need :global(svg) {
		color: var(--tone);
	}
	.need.met {
		border-style: dashed;
	}
	.hazard {
		color: var(--dw-hazard);
		font-weight: 600;
	}
	.result {
		color: var(--on-table-hot);
	}
	.result.ok {
		color: var(--dw-prestige);
	}
	.soft {
		color: var(--on-table-soft);
	}
	/* with nothing in flight it is one line on a narrow board */
	@container board (max-width: 39.99rem) {
		:global(.board:not(.busy)) .now {
			height: auto;
			min-height: 0;
		}
	}
	/* a contract in flight takes the room a column's stage has spare, so what was played shows */
	@container (min-height: 680px) and (min-width: 640px) {
		:global(.board.busy) .now {
			height: 10rem;
		}
	}
	/* After the rules above, which these override. A tall stage: room for two rows of players. */
	@container (min-height: 860px) {
		.now {
			height: 11.5rem;
		}
	}
</style>
