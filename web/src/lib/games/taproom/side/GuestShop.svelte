<!--
	What Beer wins over: one guest an evening, each with the die they'll want, what they'll pay and
	what they bring right away, and Nobles, one to three at once.
-->
<script lang="ts">
	import type { PublicView } from '#lib/engine/taproom.js';
	import Amount from '../Amount.svelte';
	import { RULES, bonusText, guestOf } from '../data.js';
	import Die from '../Die.svelte';
	import { paint } from '../paint.js';
	import { ofType } from '../plan.js';
	import type { Planner } from '../planner.svelte.js';
	import ShopRow from './ShopRow.svelte';

	let { pub, me, plan }: { pub: PublicView; me: number; plan: Planner } = $props();
	const p = $derived(pub.players[me]);
	const serving = $derived(pub.phase === 'serve' && pub.serving === me);
	const guests = $derived([...(pub.pile3Top ? [pub.pile3Top] : []), ...pub.display]);
	const can = $derived(
		new Set(plan.spending ? ofType(plan.legal, 'recruit').map((a) => a.card) : [])
	);
	const noble = $derived(
		new Set(plan.spending ? ofType(plan.legal, 'nobles').map((a) => a.count) : [])
	);
	function why(card: number, cost: number): string | null {
		if (can.has(card)) return null;
		if (!serving) return 'You win guests over while you serve';
		if (p.recruited) return 'One guest an evening';
		if (p.beer < cost) return `${cost - p.beer} more Beer needed`;
		return 'Not right now';
	}
</script>

<div class="grid gap-1.5" data-tut="guest-shop">
	<div class="nobles" data-shop="noble:row" class:ready={noble.size > 0}>
		<img src={paint.card({ type: 'noble' })} alt="" />
		<span class="words">
			<b>Nobles</b>
			<small>{RULES.noble.vp} points</small>
		</span>
		{#each RULES.nobleCosts as cost, i (i)}
			<button
				type="button"
				class="many"
				class:lit={noble.has(i + 1)}
				class:on={plan.staged?.from === `noble:${i + 1}`}
				data-shop="noble:{i + 1}"
				data-tut="noble:{i + 1}"
				aria-label="{i + 1} for {cost} Beer"
				aria-disabled={!noble.has(i + 1)}
				onclick={() => plan.nobles(i + 1)}
			>
				<b class="num">×{i + 1}</b>
				<Amount of="beer" n={cost} size={15} />
			</button>
		{/each}
	</div>
	{#each guests as g (g.card)}
		{@const def = guestOf(g.face)}
		{#if def}
			<ShopRow
				id="guest:{g.card}"
				tut="guest:{g.card}"
				art={paint.card({ type: 'guest', cost: def.cost, bonus: def.bonus })}
				name="Guest"
				vp={def.vp}
				cost={def.cost}
				pay="beer"
				why={why(g.card, def.cost)}
				on={plan.staged?.from === `guest:${g.card}`}
				onclick={() => plan.recruit(g.card, g.face)}
			>
				<span class="wants">
					<Die value={def.die} size={15} /> pays <Amount of="thaler" n={def.pay} size={14} />
				</span>
				{#if def.bonus.type !== 'none'}<span class="now">Now: {bonusText(def.bonus)}</span>{/if}
			</ShopRow>
		{/if}
	{/each}
</div>

<style>
	.nobles {
		display: flex;
		height: 2.75rem;
		align-items: stretch;
		gap: 0.3rem;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 0.5rem;
		background: var(--surface-2);
		padding-right: 0.3rem;
	}
	.nobles.ready {
		border: 2px solid var(--accent);
	}
	img {
		width: 3rem;
		height: 100%;
		flex: none;
		object-fit: cover;
		object-position: 50% 18%;
	}
	.words {
		display: grid;
		flex: 1;
		align-content: center;
		padding-left: 0.2rem;
		font-size: 0.86rem;
		line-height: 1.15;
	}
	small {
		color: var(--ink-soft);
		font-size: 0.74rem;
	}
	.many {
		display: grid;
		min-width: 2.75rem;
		align-content: center;
		justify-items: center;
		gap: 0.1rem;
		margin: 0.15rem 0;
		border: 1px solid var(--line);
		border-radius: 0.4rem;
		background: var(--surface);
		color: var(--ink-soft);
		font-size: 0.76rem;
	}
	.many.lit {
		border: 2px solid var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, var(--surface));
		color: var(--ink);
	}
	.many.on {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.wants {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
	}
	.now {
		color: var(--ink);
		font-weight: 600;
	}
	:global(.on) .now {
		color: inherit;
	}
	@media (min-width: 1024px) and (max-width: 1180px) {
		.nobles .words small {
			display: none;
		}
		.many {
			min-width: 0;
			padding-inline: 0.25rem;
		}
	}
</style>
