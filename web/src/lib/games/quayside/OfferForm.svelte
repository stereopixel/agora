<!--
	The offer being made: who it's to (anyone, by default), then what you give and what you want:
	lots, tiles and money, all tappable. From anyone you can ask only for money and tiles by trade
	(R5.2). It sits in a sheet on phones and in the rail on wide screens, where lots tapped on the
	board are added to it too. A counter-offer opens here filled in with the sides swapped.
-->
<script lang="ts" module>
	import type { Bundle } from '#lib/engine/quayside.js';
	export interface Draft {
		/** null: anyone. */
		to: number | null;
		give: Bundle;
		take: Bundle;
	}
	export const emptyBundle = (): Bundle => ({ lots: [], tiles: [], money: 0, trades: [] });
	const emptyB = (b: Bundle) => !b.lots.length && !b.tiles.length && !b.money && !b.trades.length;
	/** Whether a draft can be sent: it moves something, and you have the money you give. */
	export const draftReady = (d: Draft, money: number) =>
		!(emptyB(d.give) && emptyB(d.take)) && d.give.money <= money;
	/** The draft as an action's fields: from anyone only money and trades, else no trades. */
	export function draftAction(d: Draft) {
		const take: Bundle =
			d.to === null
				? { lots: [], tiles: [], money: d.take.money, trades: d.take.trades }
				: { lots: d.take.lots, tiles: d.take.tiles, money: d.take.money, trades: [] };
		const give: Bundle = {
			lots: d.give.lots,
			tiles: d.give.tiles,
			money: d.give.money,
			trades: []
		};
		return { type: 'offer' as const, to: d.to, give, take };
	}
</script>

<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import PartnerPicker from '#lib/design/PartnerPicker.svelte';
	import { MAP, TRADES, marks, type PublicView } from '#lib/engine/quayside.js';
	import TradeTile from './TradeTile.svelte';

	interface Props {
		draft: Draft;
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		onsend: (d: Draft) => void;
		/** In the rail (not a sheet): its own heading and buttons. */
		oncancel?: () => void;
	}
	let { draft = $bindable(), pub, me, name, onsend, oncancel }: Props = $props();

	const others = $derived([...Array(pub.seats).keys()].filter((s) => s !== me));
	const lotsOf = (seat: number) => pub.lots.flatMap((l, i) => (l.owner === seat ? [i] : []));

	function toggle<T>(xs: T[], x: T): T[] {
		return xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x];
	}
	function setPartner(s: number | null) {
		// What you asked of the last partner isn't theirs to give; the money still stands.
		draft = { to: s, give: draft.give, take: { ...emptyBundle(), money: draft.take.money } };
	}
	function stepTrade(t: number, by: number) {
		const ts = [...draft.take.trades];
		if (by > 0) ts.push(t);
		else {
			const i = ts.indexOf(t);
			if (i >= 0) ts.splice(i, 1);
		}
		draft = { ...draft, take: { ...draft.take, trades: ts.sort((a, b) => a - b) } };
	}
	const wanted = (t: number) => draft.take.trades.filter((x) => x === t).length;
	const STEP = 5_000;
	function nudge(side: 'give' | 'take', by: number) {
		const b = draft[side];
		const cap = side === 'give' ? pub.money[me] : Infinity;
		draft = { ...draft, [side]: { ...b, money: Math.max(0, Math.min(cap, b.money + by)) } };
	}
	function typed(side: 'give' | 'take', v: string) {
		const n = Math.max(0, Math.floor(Number(v.replace(/[^\d]/g, '')) || 0));
		draft = { ...draft, [side]: { ...draft[side], money: n } };
	}

	const ready = $derived(draftReady(draft, pub.money[me]));
	const quarter = (lot: number) => MAP.quarters[MAP.lots[lot].quarter].name;
</script>

{#snippet money(kind: 'give' | 'take')}
	{@const b = draft[kind]}
	<p class="label mt-4">Money</p>
	<div class="mt-1.5 flex items-center gap-1.5">
		<button
			class="btn-secondary btn-icon"
			aria-label="5,000 less"
			disabled={b.money === 0}
			onclick={() => nudge(kind, -STEP)}
		>
			<span aria-hidden="true" class="text-lg leading-none">−</span>
		</button>
		<input
			class="field w-32 text-center tabular-nums"
			inputmode="numeric"
			aria-label={kind === 'give' ? 'Money you give' : 'Money you get'}
			value={marks(b.money)}
			onchange={(e) => typed(kind, e.currentTarget.value)}
		/>
		<button
			class="btn-secondary btn-icon"
			data-tut="offer-{kind}-plus"
			aria-label="5,000 more"
			disabled={kind === 'give' && b.money + STEP > pub.money[me]}
			onclick={() => nudge(kind, STEP)}
		>
			<Icon name="plus" size={18} />
		</button>
		{#if kind === 'give'}
			<span class="ml-1 text-sm text-ink-soft tabular-nums">of {marks(pub.money[me])}</span>
		{/if}
	</div>
{/snippet}

{#snippet anyone()}
	<section class="mt-5">
		<h3 class="text-sm font-semibold">You get from whoever takes it</h3>
		<p class="mt-0.5 text-xs text-ink-soft">
			Ask anyone for money or tiles of a trade. You choose among those who say yes.
		</p>
		<p class="label mt-3">Tiles of a trade</p>
		<ul class="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
			{#each TRADES as t (t.id)}
				{@const n = wanted(t.id)}
				<li class="trade-ask" class:on={n > 0}>
					<button
						class="flex min-w-0 flex-1 items-center gap-1.5"
						aria-label="Ask for a {t.name} tile{n ? `, ${n} asked` : ''}"
						disabled={draft.take.trades.length >= 20}
						onclick={() => stepTrade(t.id, 1)}
					>
						<TradeTile trade={t.id} size="sm" count={Math.max(n, 1)} />
						<span class="min-w-0 truncate text-left text-xs font-medium">{t.name}</span>
					</button>
					{#if n}
						<button
							class="minus"
							aria-label="One {t.name} tile fewer"
							onclick={() => stepTrade(t.id, -1)}
						>
							−
						</button>
					{/if}
				</li>
			{/each}
		</ul>
		{@render money('take')}
	</section>
{/snippet}

{#snippet side(kind: 'give' | 'take', seat: number)}
	{@const b = draft[kind]}
	{@const lots = lotsOf(seat)}
	{@const tiles = pub.tiles[seat] ?? []}
	<section class="mt-5">
		<h3 class="flex items-center gap-2 text-sm font-semibold">
			{kind === 'give' ? 'You give' : `You get from ${name(seat)}`}
		</h3>
		<p class="label mt-3">Lots</p>
		{#if lots.length}
			<div class="mt-1.5 flex flex-wrap gap-1.5">
				{#each lots as lot (lot)}
					{@const shop = pub.lots[lot].shop}
					{@const on = b.lots.includes(lot)}
					<button
						class="lot-pick"
						class:on
						data-tut="offer-{kind}-lot:{lot}"
						aria-pressed={on}
						aria-label="Lot {lot + 1}, {quarter(lot)}{shop !== null
							? `, ${TRADES[shop].name}`
							: ', empty'}"
						style={shop !== null ? `--t: var(--trade-${shop})` : ''}
						onclick={() => (draft = { ...draft, [kind]: { ...b, lots: toggle(b.lots, lot) } })}
					>
						{#if shop !== null}<span class="dot" aria-hidden="true"></span>{/if}
						{lot + 1}
					</button>
				{/each}
			</div>
		{:else}
			<p class="mt-1 text-sm text-ink-soft">No lots.</p>
		{/if}
		<p class="label mt-4">Tiles</p>
		{#if tiles.length}
			<div class="mt-1.5 flex flex-wrap gap-1.5">
				{#each tiles as t (t.card)}
					{@const on = b.tiles.includes(t.card)}
					{#if t.trade !== null}
						<button
							class="tile-pick"
							class:on
							data-tut="offer-{kind}-tile:{t.trade}"
							aria-pressed={on}
							aria-label="{TRADES[t.trade].name} tile"
							onclick={() =>
								(draft = { ...draft, [kind]: { ...b, tiles: toggle(b.tiles, t.card) } })}
						>
							<TradeTile trade={t.trade} size="md" />
						</button>
					{/if}
				{/each}
			</div>
		{:else}
			<p class="mt-1 text-sm text-ink-soft">No tiles.</p>
		{/if}
		{@render money(kind)}
	</section>
{/snippet}

{#snippet fields()}
	<p class="label">Trade with</p>
	<div class="mt-2">
		<PartnerPicker seats={others} value={draft.to} {name} onpick={setPartner} />
	</div>
	{@render side('give', me)}
	{#if draft.to !== null}
		{@render side('take', draft.to)}
	{:else}
		{@render anyone()}
	{/if}
{/snippet}

{#if oncancel}
	<section aria-label="Make an offer">
		<div class="flex items-center gap-2">
			<h3 class="flex-1 text-base font-semibold">Make an offer</h3>
			<button class="btn-ghost btn-sm h-11" onclick={oncancel}>Cancel</button>
		</div>
		<p class="mt-0.5 text-xs text-ink-soft">Tap lots on the board to add them.</p>
		<div class="mt-3">{@render fields()}</div>
		<div class="mt-5">
			<button
				class="btn-primary w-full"
				data-tut="offer-send"
				disabled={!ready}
				onclick={() => onsend(draft)}
			>
				{draft.to === null ? 'Send offer to anyone' : `Send offer to ${name(draft.to)}`}
			</button>
		</div>
	</section>
{:else}
	{@render fields()}
{/if}

<style>
	.trade-ask {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.25rem;
		border-radius: 0.75rem;
		border: 1px solid var(--line);
		padding: 0.2rem 0.3rem 0.2rem 0.4rem;
	}
	.trade-ask .minus {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2.25rem;
		border-radius: 0.5rem;
		font-size: 1.1rem;
		color: var(--ink-soft);
	}
	.trade-ask.on,
	.lot-pick.on {
		border-color: var(--accent);
		background: var(--accent-soft);
		box-shadow: 0 0 0 1px var(--accent);
	}
	.lot-pick {
		display: inline-flex;
		min-width: 2.75rem;
		height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		border-radius: 0.75rem;
		border: 1px solid var(--line-strong);
		padding: 0 0.6rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.lot-pick .dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 0.2rem;
		background: var(--t);
	}
	.tile-pick {
		border-radius: 0.875rem;
		padding: 2px;
		box-shadow: 0 0 0 2px transparent;
	}
	.tile-pick.on {
		box-shadow: 0 0 0 2.5px var(--accent);
	}
</style>
