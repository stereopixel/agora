<!--
	What every seat can take: the Guests on offer (and the pile of 3-Beer Guests), the Nobles, the
	five Tavern card piles and the Monastery. A pile glows while the matching mode is on and you
	can afford it; tap it to stage the move (the prompt bar confirms).
-->
<script lang="ts">
	import { KINDS, KIND_NAME, type PublicView } from '#lib/engine/taproom.js';
	import CardFace from './CardFace.svelte';
	import Chip from './Chip.svelte';
	import { RULES } from './data.js';
	import { buyable, ofType } from './plan.js';
	import type { Planner } from './planner.svelte.js';

	interface Props {
		pub: PublicView;
		me: number;
		plan: Planner;
		onmonastery: () => void;
	}
	let { pub, me, plan, onmonastery }: Props = $props();

	const mine = $derived(pub.players[me]);
	const recruitable = $derived(new Set(ofType(plan.legal, 'recruit').map((a) => a.card)));
	const canBuy = $derived(buyable(plan.legal));
	const guests = $derived(pub.pile3Top ? [pub.pile3Top, ...pub.display] : pub.display);
</script>

<div class="market" aria-label="The market">
	<section aria-label="Guests" class="group">
		<h3>Guests</h3>
		<ul>
			{#each guests as g, i (g.card)}
				{@const on = plan.mode === 'recruit' && recruitable.has(g.card)}
				<li>
					<button
						type="button"
						class="pick"
						disabled={!on}
						aria-label={on ? 'Recruit this Guest' : 'Guest'}
						onclick={() => plan.tapGuest(g.card, g.face)}
					>
						<CardFace face={g.face} width={52} glow={on} dim={plan.mode === 'recruit' && !on} />
						{#if i === 0 && pub.pile3Top}<span class="count">×{pub.pile3}</span>{/if}
					</button>
				</li>
			{/each}
			{#if pub.guestDraw > 0}
				<li><CardFace back width={52} note={String(pub.guestDraw)} /></li>
			{/if}
		</ul>
	</section>

	<section aria-label="Nobles" class="group">
		<h3>Nobles</h3>
		<CardFace back width={52} note={`${pub.nobles} left`} />
		<p class="note">{RULES.nobleCosts.join(' / ')} Beer</p>
	</section>

	<section aria-label="Tavern cards" class="group">
		<h3>Tavern cards</h3>
		<ul>
			{#each KINDS as k, i (k)}
				{@const on = plan.mode === 'buy' && canBuy.includes(k)}
				<li>
					<button
						type="button"
						class="pick"
						disabled={!on}
						aria-label="{on ? 'Buy a ' : ''}{KIND_NAME[k]}, {pub.supply[i]} left"
						onclick={() => plan.tapKind(k)}
					>
						<CardFace kind={k} width={56} glow={on} dim={plan.mode === 'buy' && !on} />
						<span class="cap">{KIND_NAME[k]}<b>×{pub.supply[i]}</b></span>
						{#if mine.bought[i]}<span class="got">
								<Chip kind="vp" n="✓" size={18} label="bought this turn" />
							</span>{/if}
					</button>
				</li>
			{/each}
		</ul>
	</section>

	<button type="button" class="moon" onclick={onmonastery}>
		<span class="big">Evening {pub.turn} of {RULES.turns}</span>
		<span>Monastery Track</span>
	</button>
</div>

<style>
	.market {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 0.4rem 0.9rem;
		color: var(--tp-paper);
	}
	h3 {
		margin: 0 0 0.2rem;
		font-size: 0.75rem;
		font-weight: 700;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--tp-paper);
		opacity: 0.85;
	}
	ul {
		display: flex;
		gap: 0.3rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		position: relative;
	}
	.pick {
		position: relative;
		display: block;
		padding: 0;
		background: none;
		border: 0;
	}
	.pick:not(:disabled) {
		cursor: pointer;
	}
	.count {
		position: absolute;
		right: -0.2rem;
		bottom: -0.3rem;
		border-radius: 999px;
		background: var(--tp-ink);
		padding: 0 0.35rem;
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--tp-paper);
	}
	.cap {
		display: flex;
		flex-direction: column;
		width: 3.9rem;
		margin-left: -0.2rem;
		font-size: 0.62rem;
		line-height: 1.2;
		text-align: center;
		color: var(--tp-paper);
	}
	.got {
		position: absolute;
		left: -0.2rem;
		top: -0.3rem;
	}
	.note {
		margin: 0.2rem 0 0;
		font-size: 0.7rem;
		color: var(--tp-paper);
	}
	.moon {
		display: flex;
		min-height: 2.75rem;
		flex-direction: column;
		justify-content: center;
		gap: 0.1rem;
		margin-left: auto;
		border: 0;
		border-radius: 0.75rem;
		background: rgb(20 12 7 / 0.72);
		padding: 0.4rem 0.8rem;
		font-size: 0.75rem;
		color: var(--tp-paper);
		text-align: left;
		cursor: pointer;
	}
	.big {
		font-size: 0.95rem;
		font-weight: 700;
	}
	/* a phone keeps the market to one swipeable row, so the board has the height */
	@media (max-width: 639px) {
		.market {
			flex-wrap: nowrap;
			overflow-x: auto;
			padding-bottom: 0.25rem;
		}
		.group,
		.moon {
			flex: none;
		}
		.moon {
			margin-left: 0;
		}
	}
</style>
