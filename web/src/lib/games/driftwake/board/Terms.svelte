<!--
	Sharing out a contract (D5.1), on the board: a row for everyone, and what each gets. The Mission
	Leader keeps whatever is not given away, so the terms always add up. Beside it, the terms
	already on the table. Proposing is the bar's button.
-->
<script lang="ts">
	import SeatChip from '#lib/design/SeatChip.svelte';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { PublicView } from '#lib/engine/driftwake.js';
	import { useArt } from '#lib/skins/art.js';
	import ContractCard from '../ContractCard.svelte';
	import HazardDie from '../HazardDie.svelte';
	import { paint } from '../paint.js';
	import { PARTS, ofType, totals, type Part } from '../plan.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import Offer from './Offer.svelte';
	import type { Seat } from './seat.js';

	interface Props {
		pub: PublicView;
		me: number;
		contract: number;
		plan: Planner;
		busy: boolean;
		wide: boolean;
		seat: (s: number) => Seat;
	}
	let { pub, me, contract, plan, busy, wide, seat }: Props = $props();
	const art = useArt('driftwake');
	const NAME: Record<Part, string> = {
		prestige: 'Prestige',
		credits: 'Credits',
		bonus: 'Bonus cards',
		dice: 'Hazard dice'
	};
	const pic = (p: Part) =>
		p === 'prestige'
			? paint.prestige(art())
			: p === 'credits'
				? paint.credits(art())
				: paint.bonus(art());
	const total = $derived(totals(contract));
	const parts = $derived(PARTS.filter((p) => total[p] > 0));
	const lead = $derived(pub.missionLeader);
	/** The Mission Leader first, then round the table. */
	const seats = $derived(pub.players.map((_, k) => (lead + k) % pub.players.length));
	const can = $derived(plan.myMove && ofType(plan.legal, 'propose').length > 0);
	const form = $derived(plan.terms);
	/** You always come along to terms you propose. */
	const fixed = (s: number) => s === lead || s === me;
</script>

<div class="terms" data-tut="contract-now">
	<div class="contract" data-mission><ContractCard id={contract} flown /></div>
	<section class="form" data-tut="terms" style:--cols={parts.length} aria-label="Your terms">
		<div class="row heads">
			<span>{can ? 'Who comes along' : 'Who is at the table'}</span>
			{#each parts as p (p)}
				<span class="part">
					{#if p === 'dice'}<HazardDie face={0} rolling size={24} />{:else}<img
							src={pic(p)}
							alt=""
						/>{/if}
					<small>{NAME[p]} <b class="num">{total[p]}</b></small>
				</span>
			{/each}
		</div>
		{#each seats as s (s)}
			{@const who = seat(s)}
			{@const inIt = can && form.has(s)}
			<div class="row" class:in={inIt} style:--c={seatVar(s)}>
				<button
					type="button"
					class="who"
					data-tut="terms-ally-{s}"
					aria-pressed={inIt}
					disabled={!can || fixed(s)}
					onclick={() => form.toggle(s)}
				>
					<SeatChip seat={s} name={who.name} avatar={who.avatar} bot={who.bot} size="sm" />
					<span>
						<b>{who.name}</b>
						<small>
							{s === lead
								? can
									? 'keeps the rest'
									: 'Mission Leader'
								: inIt
									? 'comes along'
									: can
										? 'tap to add'
										: ''}
						</small>
					</span>
				</button>
				{#each parts as p (p)}
					<span class="cell">
						{#if !can}<b class="num">–</b>{:else if s === lead}<b class="num big">
								{form.of(s, p)}
							</b>
						{:else if !wide}
							<!-- one large target gives one more; a slip is taken back beside it -->
							{#if form.of(s, p)}
								<button
									type="button"
									class="less"
									aria-label="{NAME[p]}: one less for {who.name}"
									onclick={() => form.add(s, p, -1)}
								>
									−
								</button>
							{/if}
							<button
								type="button"
								class="num give"
								data-tut="terms-cell-{s}-{p}"
								aria-label="{NAME[p]} for {who.name}: {form.of(s, p)}. Tap to give one more"
								disabled={!form.rest(p)}
								onclick={() => form.add(s, p, 1)}
							>
								{form.of(s, p) || '+'}
							</button>
						{:else}
							<button
								type="button"
								aria-label="{NAME[p]}: one less for {who.name}"
								disabled={!form.of(s, p)}
								onclick={() => form.add(s, p, -1)}
							>
								−
							</button>
							<b class="num" class:zero={!form.of(s, p)}>{form.of(s, p)}</b>
							<button
								type="button"
								data-tut="terms-cell-{s}-{p}"
								aria-label="{NAME[p]}: one more for {who.name}"
								disabled={!form.rest(p)}
								onclick={() => form.add(s, p, 1)}
							>
								+
							</button>
						{/if}
					</span>
				{/each}
			</div>
		{/each}
	</section>
	<section class="offers" aria-label="Terms on the table">
		<h3>On the table</h3>
		{#each pub.proposals as p (p.id)}
			<Offer
				offer={p}
				{me}
				legal={plan.myMove ? plan.legal : []}
				{busy}
				{seat}
				onsend={(a) => plan.send(a)}
				onchange={can && p.from !== me ? () => form.from(p) : null}
			/>
		{:else}
			<p>No terms yet. Anyone at the table may propose.</p>
		{/each}
	</section>
</div>

<style>
	.terms {
		display: grid;
		height: 100%;
		min-height: 0;
		grid-template-columns: 15.5rem minmax(0, 1fr) 17rem;
		gap: 0.6rem;
	}
	.contract {
		min-height: 0;
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
	}
	.row {
		display: grid;
		max-height: 5.5rem;
		flex: 1;
		grid-template-columns: minmax(8rem, 1.3fr) repeat(var(--cols), minmax(0, 1fr));
		align-items: center;
		gap: 0.3rem;
		border: 2px solid var(--dw-line);
		border-left: 5px solid var(--c);
		border-radius: 0.6rem;
		background: var(--dw-space);
		padding: 0.35rem 0.5rem;
	}
	.row.in {
		border-color: var(--c);
		background: var(--dw-panel);
	}
	.heads {
		flex: none;
		border: 0;
		background: none;
		padding-block: 0;
		font-weight: 700;
		font-size: 0.85rem;
	}
	.part {
		display: grid;
		justify-items: center;
		text-align: center;
		line-height: 1.2;
	}
	.part img {
		width: 1.6rem;
		height: 1.6rem;
		object-fit: contain;
	}
	small {
		font-weight: 500;
		font-size: 0.74rem;
		opacity: 0.9;
	}
	.who {
		display: flex;
		min-height: 2.75rem;
		min-width: 0;
		align-items: center;
		gap: 0.5rem;
		border-radius: 0.4rem;
		text-align: left;
	}
	.who:not(:disabled):hover {
		background: var(--dw-space-2);
	}
	.who > span {
		display: grid;
		min-width: 0;
		line-height: 1.15;
	}
	.who b {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.cell {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		font-size: 1.1rem;
	}
	.cell b {
		min-width: 1rem;
		text-align: center;
	}
	.cell .big {
		font-size: 1.35rem;
	}
	.cell .zero {
		opacity: 0.6;
	}
	.cell button {
		width: 2.2rem;
		height: 2.2rem;
		border: 2px solid var(--dw-line);
		border-radius: 0.45rem;
		background: var(--dw-space-2);
		font-weight: 800;
	}
	.cell button:not(:disabled):hover {
		background: var(--dw-band-ink);
		color: var(--dw-space);
	}
	.cell button:disabled {
		opacity: 0.35;
	}
	.offers {
		display: flex;
		min-height: 0;
		flex-direction: column;
		gap: 0.5rem;
		overflow-y: auto;
	}
	h3 {
		font-weight: 800;
	}
	p {
		font-size: 0.85rem;
		opacity: 0.9;
	}
	/* the terms on the table go under the contract */
	@container scene (max-width: 62rem) {
		.terms {
			grid-template: auto minmax(0, 1fr) / 15rem minmax(0, 1fr);
		}
		.form {
			grid-row: 1 / 3;
			grid-column: 2;
		}
		.contract {
			height: auto;
			min-height: 10rem;
		}
	}
	@container scene (max-width: 44rem) {
		.terms {
			display: flex;
			height: auto;
			flex-direction: column;
			padding-bottom: 3rem;
		}
		.contract {
			height: auto;
			order: 1;
		}
		/* what waits for your answer comes first */
		.offers:has(:global(.asks)) {
			order: -1;
		}
		.offers {
			overflow: visible;
		}
		.form {
			gap: 0.3rem;
		}
		.row {
			flex: none;
			grid-template-columns: minmax(4.6rem, 5.2rem) repeat(var(--cols), minmax(0, 1fr));
			gap: 0.1rem;
			padding: 0 0.2rem;
		}
		.part small {
			font-size: 0;
		}
		.part small b {
			font-size: 0.85rem;
		}
		.part {
			display: flex;
			align-items: center;
			justify-content: center;
			gap: 0.25rem;
		}
		.who :global(.chip) {
			display: none;
		}
		.cell {
			gap: 0;
		}
		.cell .less {
			width: auto;
			height: 2.75rem;
			flex: 0 1 2.75rem;
		}
		.cell .give {
			width: auto;
			min-width: 0;
			flex: 1 1 2.75rem;
			max-width: 3.6rem;
			height: 2.75rem;
			font-size: 1.1rem;
		}
	}
</style>
