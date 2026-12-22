<!--
	The contract now (M16): painted bridge console deck plate, who is in with their seat-tinted
	starship pawn, hazard dice, what they played, who holds the floor and what is still needed;
	terms while negotiated; else whose turn it is. Anchored with `data-fx-now` & `data-fx-seat`.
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
	import { paint } from '../paint.js';
	import { shareText } from '../plan.js';
	import { cssUrl, useArt } from '#lib/skins/art.js';

	const art = useArt('driftwake');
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

<section
	class="now order-0 rounded-lg p-2.5"
	style:--dw-deck={cssUrl(paint.deck(art()))}
	aria-label="The contract now"
	aria-live="polite"
	data-fx-now
	data-tut="contract-now"
>
	{#if run}
		{@const j = contract(run.contract)}
		<div class="flex flex-wrap items-center gap-x-3 gap-y-1">
			<h3 class="text-sm font-bold">{j.name}</h3>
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
							<span class="num">{run.left[i] === 0 ? '✓' : `${run.left[i]} more`}</span>
							<span class="sr-only">{REQ_NAME[r]}</span>
						</span>
					{/if}
				{/each}
			</span>
			{#if pub.phase === 'rewards' && pub.success !== null}
				<span class="result text-xs font-bold" class:ok={pub.success}>
					{pub.success ? 'Done' : 'Failed'}
				</span>
			{/if}
		</div>
		<ul class="work-grid mt-1.5 grid gap-1.5 xl:grid-cols-2">
			{#each run.work as w (w.seat)}
				{@const sh = share(w.seat)}
				{@const played = pub.players[w.seat].play}
				<li
					class="seatrow flex min-w-0 flex-col justify-between gap-1 rounded-md px-2 py-1"
					class:floor={floor === w.seat}
					data-fx-seat={w.seat}
				>
					<div
						class="seat-head flex h-6 min-w-0 shrink-0 items-center gap-x-1.5 overflow-hidden whitespace-nowrap"
					>
						<img src={paint.shipPawn(w.seat)} alt="" class="size-5 shrink-0 object-contain" />
						<span class="shrink-0 text-sm font-semibold">
							{w.seat === me ? 'You' : name(w.seat)}
						</span>
						{#if floor === w.seat}
							<span class="floortag shrink-0" {@attach tooltip(WORK_HELP.floor)}>
								has the floor
							</span>
						{:else if w.passed}
							<span class="soft shrink-0 text-xs">done</span>
						{:else if run.stage === 'ready' && !w.ready}
							<span class="soft shrink-0 text-xs">getting ready</span>
						{/if}
						{#if sh}
							<span class="soft min-w-0 truncate text-xs" {@attach tooltip(shareHelp(sh))}>
								{shareText(sh)}
							</span>
						{/if}
						<span class="ml-auto flex shrink-0 items-center gap-1">
							{#each w.dice as d, i (i)}
								<HazardDie
									face={d.face}
									negated={d.negated}
									size={20}
									rolling={rolling === w.seat}
								/>
							{/each}
							{#if w.dice.length || w.hazard}
								<span class="hazard text-xs num" {@attach tooltip(WORK_HELP.hazard)}>
									{Math.max(0, w.hazard - w.blocks)} hazard
								</span>
							{/if}
							<span class="soft text-xs num" {@attach tooltip(WORK_HELP.actions)}>
								{w.actions} act.
							</span>
						</span>
					</div>
					<div
						class="played-strip flex h-11 min-w-0 shrink-0 items-center gap-1 overflow-hidden sm:h-9"
						aria-label="Played"
					>
						{#if played.length}
							{#each played as c (c.card)}
								<button
									type="button"
									class="played flex min-h-11 w-28 min-w-0 shrink basis-28 cursor-pointer items-center text-left sm:min-h-8"
									aria-label="Read {faceName(c.face)}"
									onclick={() => onread({ face: c.face })}
								>
									<span class="w-full"><CardFace face={c.face} small /></span>
								</button>
							{/each}
						{:else}
							<span class="soft text-xs opacity-50">No cards played</span>
						{/if}
					</div>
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
		<h3 class="text-sm font-bold">Terms for {j.name}</h3>
		{#if pub.proposals.length}
			<ul class="mt-1.5 grid gap-1.5">
				{#each pub.proposals as p (p.id)}
					<li class="seatrow rounded-md px-2 py-1 text-sm">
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
		<p class="my-auto flex items-center gap-2 text-sm">
			<img src={paint.shipPawn(pub.missionLeader)} alt="" class="size-5 shrink-0 object-contain" />
			<span>
				{pub.missionLeader === me ? 'You are' : `${name(pub.missionLeader)} is`} Mission Leader{solo
					? ` · round ${pub.turn} of 10`
					: ` · turn ${pub.turn}`}.
			</span>
		</p>
	{/if}
</section>

<style>
	.now {
		display: flex;
		flex-direction: column;
		background:
			linear-gradient(180deg, rgb(16 24 38 / 0.84), rgb(14 21 34 / 0.9)),
			var(--dw-deck) center / 240px repeat;
		border: 1px solid color-mix(in srgb, var(--dw-prestige) 35%, var(--plate-line));
		color: var(--on-plate);
		flex: none;
		min-height: 7.5rem;
	}
	@media (min-width: 640px) {
		.now {
			height: 9.5rem;
			overflow-y: auto;
		}
	}
	.work-grid {
		grid-auto-rows: 1fr;
	}
	.seatrow {
		background: rgb(10 16 28 / 0.58);
		border: 1px solid rgb(255 255 255 / 0.08);
	}
	.work-grid .seatrow {
		height: 5.25rem;
		min-height: 5.25rem;
		max-height: 5.25rem;
	}
	@media (min-width: 640px) {
		.work-grid .seatrow {
			height: 4.625rem;
			min-height: 4.625rem;
			max-height: 4.625rem;
		}
	}
	.played-strip {
		/* never a horizontal scrollbar: the played cards shrink to share the row */
		overflow-x: hidden;
	}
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
		box-shadow: inset 3px 0 0 var(--dw-prestige);
	}
	.floortag {
		font-size: 0.75rem;
		font-weight: 700;
		padding: 0 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--dw-prestige);
		color: var(--on-plate);
	}
	.need {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		padding: 0 0.45rem;
		border-radius: 999px;
		border: 1px solid var(--tone);
		background: rgb(10 16 28 / 0.55);
		color: var(--on-plate);
	}
	.need :global(svg) {
		color: var(--tone);
	}
	.need.met {
		border-style: dashed;
	}
	.hazard {
		color: var(--dw-hazard);
	}
	.result {
		color: var(--on-plate-hot);
	}
	.result.ok {
		color: var(--dw-prestige);
	}
	.soft {
		color: var(--on-plate-soft);
	}
	@container board (max-width: 35.99rem) {
		:global(.board:not(.busy)) .now {
			height: auto;
			min-height: 0;
		}
	}
	@container stage (min-height: 902px) and (min-width: 640px) {
		.now {
			height: 12.75rem;
		}
	}
	@container stage (min-height: 1002px) and (min-width: 640px) {
		.now {
			height: 13rem;
		}
	}
</style>
