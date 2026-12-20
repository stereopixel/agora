<!--
	The Market (M16): clean, uncluttered supply strip — Guests (including 3-Beer stack), Nobles,
	and the 5 Tavern cards in one horizontal row on desktop. No Monastery clutter here.
-->
<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { KINDS, KIND_NAME, type Kind, type PublicView } from '#lib/engine/taproom.js';
	import CardFace from './CardFace.svelte';
	import Chip from './Chip.svelte';
	import { RULES } from './data.js';
	import { buyable, ofType } from './plan.js';
	import type { Planner } from './planner.svelte.js';

	export type ReadTarget =
		| { type: 'guest'; face: number; name: string }
		| { type: 'tavern'; kind: Kind; name: string };

	interface Props {
		pub: PublicView;
		me: number;
		plan: Planner;
		onread?: (target: ReadTarget) => void;
	}
	let { pub, me, plan, onread }: Props = $props();

	const wide = new MediaQuery('(min-width: 1600px)');
	const ultraWide = new MediaQuery('(min-width: 2100px)');
	const cardW = $derived(ultraWide.current ? 88 : wide.current ? 74 : 60);

	const mine = $derived(pub.players[me]);
	const recruitable = $derived(new Set(ofType(plan.legal, 'recruit').map((a) => a.card)));
	const canBuy = $derived(buyable(plan.legal));
	const guests = $derived(pub.pile3Top ? [pub.pile3Top, ...pub.display] : pub.display);
	const direct = $derived(plan.canDirectTap);
</script>

<div class="market plate" data-tut="market" aria-label="The market">
	<section aria-label="Guests" class="group" data-tut="market-guests">
		<h3>Guests</h3>
		<ul>
			{#each guests as g, i (g.card)}
				{@const affordable = recruitable.has(g.card)}
				{@const on = (plan.mode === 'recruit' || direct) && affordable}
				{@const highlight = plan.mode === 'recruit' && affordable}
				<li>
					<button
						type="button"
						class="pick"
						class:direct={direct && affordable}
						class:readable={!on && !!onread}
						data-tut={`guest:${g.card}`}
						disabled={!on && !onread}
						aria-label={on ? 'Recruit this Guest' : onread ? 'Read Guest card' : 'Guest'}
						onclick={() =>
							on
								? plan.tapGuest(g.card, g.face)
								: g.face !== null && onread?.({ type: 'guest', face: g.face, name: 'Guest' })}
					>
						<CardFace
							face={g.face}
							width={cardW}
							glow={highlight}
							dim={plan.mode === 'recruit' && !affordable}
						/>
						{#if i === 0 && pub.pile3Top}
							<span class="count num">×{pub.pile3}</span>
						{/if}
					</button>
				</li>
			{/each}
			{#if pub.guestDraw > 0}
				<li><CardFace back width={cardW} note={String(pub.guestDraw)} /></li>
			{/if}
		</ul>
	</section>

	<section aria-label="Nobles" class="group nobles-group" data-tut="market-nobles">
		<h3>Nobles</h3>
		<div class="nobles-wrap">
			<CardFace back width={cardW} note={`${pub.nobles}`} />
			<p class="note num">{RULES.nobleCosts.join(' / ')}</p>
		</div>
	</section>

	<section aria-label="Tavern cards" class="group tavern-group" data-tut="market-tavern">
		<h3>Tavern cards</h3>
		<ul>
			{#each KINDS as k, i (k)}
				{@const affordable = canBuy.includes(k)}
				{@const on = (plan.mode === 'buy' || direct) && affordable}
				{@const highlight = plan.mode === 'buy' && affordable}
				<li>
					<button
						type="button"
						class="pick"
						class:direct={direct && affordable}
						class:readable={!on && !!onread}
						data-tut={`tavern:${k}`}
						disabled={!on && !onread}
						aria-label="{on ? 'Buy a ' : onread ? 'Read ' : ''}{KIND_NAME[k]}, {pub.supply[i]} left"
						onclick={() =>
							on
								? plan.tapKind(k)
								: onread?.({ type: 'tavern', kind: k, name: KIND_NAME[k] })}
					>
						<CardFace
							kind={k}
							width={cardW}
							glow={highlight}
							dim={plan.mode === 'buy' && !affordable}
						/>
						<span class="count num">×{pub.supply[i]}</span>
						{#if mine.bought[i]}
							<span class="got">
								<Chip kind="vp" n="✓" size={18} label="bought this turn" />
							</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.market {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: center;
		gap: 0.4rem 0.6rem;
		padding: 0.4rem 0.6rem;
		color: var(--on-plate);
	}
	.group {
		display: flex;
		flex-direction: column;
	}
	.nobles-group {
		padding-inline: 0.45rem;
		border-left: 1px solid rgb(255 255 255 / 0.12);
		border-right: 1px solid rgb(255 255 255 / 0.12);
	}
	h3 {
		margin: 0 0 0.2rem;
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--on-plate-soft);
	}
	ul {
		display: flex;
		gap: 0.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	@media (min-width: 1600px) {
		.market {
			gap: 0.5rem 1.25rem;
			padding: 0.55rem 0.85rem;
		}
		.nobles-group {
			padding-inline: 0.85rem;
		}
		ul {
			gap: 0.42rem;
		}
	}
	li {
		position: relative;
	}
	.nobles-wrap {
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.pick {
		position: relative;
		display: block;
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		background: none;
		border: 0;
		border-radius: 0.45rem;
		transition: transform 120ms ease;
	}
	.pick:not(:disabled) {
		cursor: pointer;
	}
	.pick.direct:hover {
		transform: translateY(-2px);
	}
	.pick:focus-visible {
		outline: 2px solid var(--on-plate-hot);
		outline-offset: 2px;
	}
	.count {
		position: absolute;
		z-index: 4;
		right: -0.18rem;
		bottom: -0.18rem;
		border-radius: 999px;
		background: var(--tp-ink);
		border: 1px solid rgb(255 255 255 / 0.18);
		padding: 0.02rem 0.32rem;
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--tp-paper);
	}
	.got {
		position: absolute;
		z-index: 4;
		left: -0.18rem;
		top: -0.22rem;
	}
	.note {
		margin: 0.12rem 0 0;
		font-size: 0.68rem;
		color: var(--on-plate-soft);
		white-space: nowrap;
	}

	/* A phone keeps the market to one swipeable row so the tavern keeps height. */
	@media (max-width: 639px) {
		.market {
			flex-wrap: nowrap;
			justify-content: flex-start;
			overflow-x: auto;
			scroll-snap-type: x proximity;
			padding: 0.45rem 0.6rem;
		}
		.group {
			flex: none;
			scroll-snap-align: start;
		}
	}
</style>
