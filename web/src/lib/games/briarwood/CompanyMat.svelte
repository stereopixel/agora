<!--
	The Riverfolk Company's board (RIVERFOLK.md RV11): whose warriors lie in its three boxes, the
	trade posts out, and what each service costs. Yours sets the prices: while they can change, each
	of the four is a button.
-->
<script lang="ts">
	import { SERVICES, type Boxes, type Company, type PublicView } from '#lib/engine/briarwood.js';
	import ActMark from '#lib/design/ActMark.svelte';
	import Sym from '#lib/design/Sym.svelte';
	import { tooltip } from '#lib/design/tooltip.js';
	import type { BoardActs } from './board-acts.js';
	import { FACTION_SHORT, SERVICE_NAME, SUIT_NAME, WARRIOR_FACTIONS } from './data.js';
	import SuitGlyph from './SuitGlyph.svelte';
	import { BW, warriorPic } from './symbols.js';

	let {
		pub,
		company,
		seat,
		acts
	}: { pub: PublicView; company: Company; seat: number; acts?: BoardActs } = $props();
	const SUITS = ['fox', 'rabbit', 'mouse'] as const;
	const boxes = $derived([
		{ name: 'Funds', of: company.funds, tip: 'Spent and committed in your Day.' },
		{ name: 'Committed', of: company.committed, tip: 'Used this turn; back in Funds at Dawn.' },
		{ name: 'Payments', of: company.payments, tip: 'Paid for services; Funds at Dawn.' }
	]);
	const owners = (b: Boxes) =>
		WARRIOR_FACTIONS.flatMap((f, i) =>
			b[i] ? [{ f, n: b[i], seat: pub.players.findIndex((p) => p.faction === f) }] : []
		);
	const setting = $derived(acts?.prices ?? null);
	const price = (i: number) => setting?.now[i] ?? company.prices[i];
</script>

<div class="board">
	<ul class="boxes">
		{#each boxes as b (b.name)}
			<li {@attach tooltip(b.tip)}>
				<span class="soft">{b.name}</span>
				<span class="who">
					{#each owners(b.of) as o (o.f)}
						<span role="img" aria-label="{o.n} of the {FACTION_SHORT[o.f]}">
							<img src={warriorPic(o.f, o.seat)} alt="" draggable="false" /><b>{o.n}</b>
						</span>
					{:else}<span class="soft">none</span>{/each}
				</span>
			</li>
		{/each}
	</ul>
	<ul class="posts" aria-label="Trade posts out">
		{#each SUITS as suit, i (suit)}
			{@const n = 3 - company.posts[i]}
			<li
				role="img"
				aria-label="{n} of 3 {SUIT_NAME[suit]} trade posts out"
				{@attach tooltip(
					`${n} of 3 ${SUIT_NAME[suit]} trade posts out. Each scores 2, and lets you craft with a ${SUIT_NAME[suit]} fund.`
				)}
			>
				<SuitGlyph {suit} size={20} />
				{#each { length: 3 } as _, k (k)}
					<span class="post" class:empty={k >= n}>
						<Sym set={BW} of="trade" {seat} size={20} />
					</span>
				{/each}
			</li>
		{/each}
	</ul>
	<ul class="services" class:first={acts?.phone && setting} aria-label="Service prices">
		{#each SERVICES as s, i (s)}
			<li>
				<span class="what">{SERVICE_NAME[s]}</span>
				<span class="pips" role="group" aria-label="{SERVICE_NAME[s]} costs {price(i)}">
					{#each [1, 2, 3, 4] as n (n)}
						{@const on = price(i) === n}
						{#if setting}
							<button
								class:on
								aria-pressed={on}
								aria-label="{SERVICE_NAME[s]}: {n} warrior{n > 1 ? 's' : ''}"
								data-tut="price:{i}:{n}"
								onclick={() => setting.set(i, n)}
							>
								{#if !on}<ActMark radius={6} inset={0} still />{/if}{n}
							</button>
						{:else}<i class:on>{n}</i>{/if}
					{/each}
				</span>
			</li>
		{/each}
	</ul>
</div>

<style>
	.board {
		display: grid;
		gap: 0.5rem;
		font-size: 0.78rem;
	}
	.soft {
		color: var(--ink-soft);
	}
	.boxes {
		display: grid;
		grid-template-columns: 1.4fr 1fr 1fr;
		gap: 0.3rem;
	}
	.boxes li {
		min-height: 2.9rem;
		border: 1px solid var(--line-strong);
		border-radius: 0.45rem;
		padding: 0.15rem 0.35rem;
	}
	.who {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.4rem;
	}
	.who > span {
		display: inline-flex;
		align-items: center;
	}
	.who img {
		width: 20px;
		height: 24px;
		object-fit: contain;
	}
	.who b {
		font-size: 0.95rem;
	}
	.posts {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}
	.posts li {
		display: flex;
		align-items: center;
		gap: 1px;
	}
	.post.empty {
		filter: grayscale(1);
		opacity: 0.28;
	}
	.services {
		display: grid;
		gap: 0.25rem;
	}
	.first {
		order: -1;
	}
	.first .pips > * {
		width: 2.9rem;
		height: 2.75rem;
	}
	.services li {
		display: flex;
		align-items: center;
	}
	.what {
		flex: 1;
		font-weight: 700;
	}
	.pips {
		display: flex;
		gap: 0.3rem;
	}
	.pips > * {
		position: relative;
		display: grid;
		width: 2.4rem;
		height: 1.85rem;
		place-items: center;
		border: 1px solid var(--line);
		border-radius: 0.4rem;
		font-style: normal;
		font-variant-numeric: tabular-nums;
		color: var(--ink-soft);
	}
	.pips i.on {
		border-color: var(--ink);
		background: var(--surface-2);
		font-weight: 800;
		color: var(--ink);
	}
	.pips button {
		font-weight: 700;
		color: var(--ink);
	}
	.pips button.on {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.pips button:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	/* a tablet on its side, or a low window: closer together, so your side fits without a scroll */
	@media (min-width: 768px) and (max-height: 820px) {
		.board {
			gap: 0.3rem;
		}
		.boxes li {
			min-height: 2.5rem;
		}
	}
</style>
