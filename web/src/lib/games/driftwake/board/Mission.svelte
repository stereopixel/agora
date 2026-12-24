<!--
	The contract being flown: what it needs, filling as cards are played, and a lane for everyone on
	it: their Actions, their dice and the hazard left, what they get, and the cards they played.
	Alone or with two players, the hands for hire sit under the lanes.
-->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import { tooltip } from '#lib/design/tooltip.js';
	import type { PublicView } from '#lib/engine/driftwake.js';
	import CardFace from '../CardFace.svelte';
	import ContractCard from '../ContractCard.svelte';
	import Glyph from '../Glyph.svelte';
	import HazardDie from '../HazardDie.svelte';
	import { WORK_HELP } from '../explain.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import { handPrice } from '../turn/taps.js';
	import type { Seat } from './seat.js';
	import Share from './Share.svelte';

	interface Props {
		pub: PublicView;
		me: number;
		plan: Planner;
		seat: (s: number) => Seat;
		/** How it ended, stamped on the contract while that is told. */
		result?: { success: boolean } | null;
	}
	let { pub, me, plan, seat, result = null }: Props = $props();
	const run = $derived(pub.run!);
	const floor = $derived(run.stage === 'play' ? run.floor : null);
	const hiring = $derived(pub.mode !== 'crew' && pub.mercRow.length > 0);
</script>

<div class="mission" data-tut="contract-now">
	<div class="contract" data-mission class:failed={result && !result.success}>
		<ContractCard id={run.contract} flown {run} />
		{#if result}
			<span class="stamp" {@attach paced}>{result.success ? 'Done' : 'Failed'}</span>
		{/if}
	</div>
	<div class="crew">
		<ul class="lanes">
			{#each run.work as w (w.seat)}
				{@const who = seat(w.seat)}
				{@const share = run.shares.find((x) => x.seat === w.seat)}
				{@const open = Math.max(0, w.hazard - w.blocks)}
				<li
					class:now={floor === w.seat}
					data-mine={w.seat === me ? '' : undefined}
					data-lane={w.seat}
					data-tut="lane-{w.seat}"
					style:--c={seatVar(w.seat)}
				>
					<div class="head">
						<SeatChip seat={w.seat} name={who.name} avatar={who.avatar} bot={who.bot} size="sm" />
						<span class="who">
							<b>{who.name}</b>
							<small>
								{floor === w.seat
									? 'Playing now'
									: w.passed
										? 'Done'
										: run.stage === 'ready'
											? 'About to roll'
											: 'Waiting'}
							</small>
						</span>
						<span class="acts" {@attach tooltip(WORK_HELP.actions)}>
							<Glyph name="reactor" size={15} /><b class="num">{w.actions}</b>
							<small>{w.actions === 1 ? 'Action' : 'Actions'}</small>
						</span>
						<span class="risk" class:open={open > 0} {@attach tooltip(WORK_HELP.hazard)}>
							{#each w.dice as d, i (i)}
								<HazardDie face={d.face} negated={d.negated} size={24} />
							{:else}
								{#each { length: w.assigned } as _, i (i)}
									<HazardDie face={0} rolling size={24} />
								{/each}
							{/each}
							{#if w.dice.length}<small>
									<b class="num">{open}</b> hazard
								</small>{:else if !w.assigned}
								<small>No dice</small>
							{/if}
						</span>
						{#if share}<span class="gets"><small>gets</small><Share {share} /></span>{/if}
					</div>
					<div class="played" style:--n={pub.players[w.seat].play.length}>
						{#each pub.players[w.seat].play as c (c.card)}
							<span class="mini"><CardFace face={c.face} brief /></span>
						{:else}
							<small class="none">Nothing played yet</small>
						{/each}
					</div>
				</li>
			{/each}
		</ul>
		{#if hiring}
			<section class="hire" aria-label="Hands for hire">
				<h3>For hire <small>paid from your share, if the contract succeeds</small></h3>
				<ul>
					{#each pub.mercRow as c (c.card)}
						<li data-merc={c.card}>
							<CardFace
								face={c.face}
								price={handPrice(pub, c.face)}
								on={plan.picked.merc === c.card}
								lit={plan.hireable(c.card)}
								onclick={plan.hireable(c.card) ? () => plan.tapMerc(c.card) : undefined}
							/>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
</div>

<style>
	.mission {
		display: grid;
		height: 100%;
		min-height: 0;
		grid-template-columns: 15.5rem minmax(0, 1fr);
		gap: 0.6rem;
	}
	.contract {
		position: relative;
		min-height: 0;
	}
	/* stamped like a form, on the picture: the name and what it pays stay clear */
	.stamp {
		--c: var(--good);
		position: absolute;
		z-index: 2;
		top: 30%;
		left: 50%;
		border: 0.28rem solid var(--surface);
		border-radius: 0.5rem;
		background: var(--c);
		padding: 0.1rem 1.1rem;
		color: var(--surface);
		font: 800 2.2rem/1.2 var(--font-brand);
		text-transform: uppercase;
		box-shadow: 0 6px 18px color-mix(in srgb, var(--shadow-ink) 60%, transparent);
		transform: translateX(-50%) rotate(-9deg);
		animation: stamp 0.26s cubic-bezier(0.4, 0, 0.3, 1) 0.2s both;
	}
	.failed .stamp {
		--c: var(--danger);
	}
	@keyframes stamp {
		from {
			opacity: 0;
			transform: translateX(-50%) rotate(-9deg) scale(2.4);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.stamp {
			animation: none;
		}
	}
	.crew {
		display: flex;
		min-width: 0;
		min-height: 0;
		flex-direction: column;
		gap: 0.5rem;
	}
	.lanes {
		display: grid;
		min-height: 0;
		flex: 1;
		grid-auto-rows: minmax(5.4rem, 1fr);
		gap: 0.45rem;
	}
	.lanes li {
		display: grid;
		max-height: 15rem;
		min-height: 0;
		grid-template-columns: 17.5rem minmax(0, 1fr);
		gap: 0.6rem;
		border: 2px solid var(--dw-line);
		border-left: 5px solid var(--c);
		border-radius: 0.6rem;
		background: var(--dw-space);
		padding: 0.4rem 0.6rem;
	}
	.lanes .now {
		border-color: var(--c);
		background: var(--dw-panel);
	}
	/* yours stands out: a frame in your colour and a wash of it */
	.lanes [data-mine] {
		border-color: var(--c);
		border-left-width: 9px;
		background: color-mix(in srgb, var(--c) 16%, var(--dw-space));
	}
	.head {
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-content: center;
		align-items: center;
		gap: 0.35rem 0.5rem;
	}
	.who {
		display: grid;
		min-width: 0;
		line-height: 1.15;
	}
	.who b {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	small {
		font-size: 0.74rem;
		opacity: 0.9;
	}
	.acts,
	.risk,
	.gets {
		display: flex;
		align-items: center;
		gap: 0.3rem;
	}
	.acts {
		border-radius: 1rem;
		background: var(--dw-reactor);
		padding: 0.1rem 0.6rem 0.1rem 0.4rem;
		color: var(--dw-hazard-ink);
	}
	.acts small {
		opacity: 1;
	}
	.risk {
		grid-row: 2;
		grid-column: 1 / 3;
	}
	.open small {
		border-radius: 0.3rem;
		background: var(--dw-damage);
		padding: 0.05rem 0.35rem;
		opacity: 1;
	}
	.gets {
		grid-row: 2;
		grid-column: 3;
	}
	/* one row of cards: it fans rather than wraps */
	.played {
		display: flex;
		min-width: 0;
		overflow: hidden;
	}
	.mini {
		width: 6rem;
		min-width: 0;
		flex: 0 1 6.4rem;
		padding-right: 0.4rem;
	}
	.mini:last-child {
		min-width: 6rem;
		flex-shrink: 0;
	}
	.none {
		align-self: center;
	}
	h3 {
		margin-bottom: 0.3rem;
		font-weight: 800;
		font-size: 0.9rem;
	}
	h3 small {
		font-weight: 500;
	}
	.hire ul {
		display: flex;
		gap: 0.5rem;
	}
	.hire li {
		width: 8.2rem;
		min-width: 0;
		height: 10rem;
	}
	@container scene (max-width: 44rem) {
		.mission {
			height: auto;
			grid-template-columns: 1fr;
		}
		.lanes {
			flex: none;
			grid-auto-rows: auto;
		}
		.lanes li {
			max-height: none;
			grid-template-columns: 1fr;
			gap: 0.35rem;
		}
		.played {
			height: 4.6rem;
		}
		.none {
			align-self: start;
		}
		.played:has(.none) {
			height: auto;
		}
		.mini {
			width: 4.8rem;
			flex-basis: 4.8rem;
		}
		.mini:last-child {
			min-width: 4.8rem;
		}
		.hire ul {
			overflow-x: auto;
			padding-block: 0.3rem;
		}
		.hire li {
			flex: none;
			width: 7.4rem;
		}
	}
</style>
