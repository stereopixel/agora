<!--
	The offer being made, in the trade dock (`TradeDock`): who it's to (anyone, by default), then
	the offer itself (what you give, what you get, each with its money), then one picker with a
	tab per side listing every lot and tile that side holds. Lots tapped on the board are added
	too, and everything in the offer is lit where it lives (`lights.ts`), so the dock repeats
	only what it must. From anyone you can ask only for money and tiles by trade (R5.2). A
	counter-offer opens here filled in with the sides swapped. Sending is the bar's (`offer-send`).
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
	import { litStyle, seatVar } from '#lib/design/table/seats.js';
	import Icon from '#lib/design/Icon.svelte';
	import PartnerPicker from '#lib/design/PartnerPicker.svelte';
	import Sym from '#lib/design/Sym.svelte';
	import { MAP, TRADES, marks, type PublicView } from '#lib/engine/quayside.js';
	import { QS } from './symbols.js';
	import TradeTile from './TradeTile.svelte';

	interface Props {
		draft: Draft;
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		/** Whose side the picker lists. */
		side?: 'give' | 'take';
	}
	let { draft = $bindable(), pub, me, name, side = $bindable('give') }: Props = $props();

	const others = $derived([...Array(pub.seats).keys()].filter((s) => s !== me));
	const lotsOf = (seat: number) => pub.lots.flatMap((l, i) => (l.owner === seat ? [i] : []));
	const tradeOf = (card: number) => pub.tileTrades.find(([c]) => c === card)?.[1] ?? null;
	const them = $derived(draft.to);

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
	function nudge(kind: 'give' | 'take', by: number) {
		const b = draft[kind];
		const cap = kind === 'give' ? pub.money[me] : Infinity;
		draft = { ...draft, [kind]: { ...b, money: Math.max(0, Math.min(cap, b.money + by)) } };
	}
	function typed(kind: 'give' | 'take', v: string) {
		const n = Math.max(0, Math.floor(Number(v.replace(/[^\d]/g, '')) || 0));
		draft = { ...draft, [kind]: { ...draft[kind], money: n } };
	}
	const flip = (kind: 'give' | 'take', key: 'lots' | 'tiles', x: number) =>
		(draft = { ...draft, [kind]: { ...draft[kind], [key]: toggle(draft[kind][key], x) } });
	const quarter = (lot: number) => MAP.quarters[MAP.lots[lot].quarter].name;
	const shopName = (lot: number) => {
		const shop = pub.lots[lot].shop;
		return shop !== null ? TRADES[shop].name : 'empty';
	};
	/** Whose colour each side rings in. */
	const seatOf = (kind: 'give' | 'take') => (kind === 'give' ? me : (them ?? me));
</script>

{#snippet money(kind: 'give' | 'take')}
	{@const b = draft[kind]}
	<div class="money">
		<button
			class="step dock-solid"
			aria-label="5,000 less"
			disabled={b.money === 0}
			onclick={() => nudge(kind, -STEP)}
		>
			<Icon name="minus" size={16} />
		</button>
		<!-- the whole purse is the box to type in: a full-size target -->
		<label class="purse dock-solid">
			<Sym set={QS} of="money" size={14} />
			<input
				class="w-16 bg-transparent text-center tabular-nums outline-none"
				inputmode="numeric"
				aria-label={kind === 'give' ? 'Money you give' : 'Money you get'}
				value={marks(b.money)}
				onchange={(e) => typed(kind, e.currentTarget.value)}
			/>
		</label>
		<button
			class="step dock-solid"
			data-tut="offer-{kind}-plus"
			aria-label="5,000 more"
			disabled={kind === 'give' && b.money + STEP > pub.money[me]}
			onclick={() => nudge(kind, STEP)}
		>
			<Icon name="plus" size={16} />
		</button>
		{#if kind === 'give'}
			<span class="of dock-solid tabular-nums">of {marks(pub.money[me])}</span>
		{/if}
	</div>
{/snippet}

<!-- one side of the offer as it stands: tap a piece to take it out -->
{#snippet summary(kind: 'give' | 'take')}
	{@const b = draft[kind]}
	{@const seat = seatOf(kind)}
	<section class="sum" style="--c: {seatVar(seat)}; {litStyle(seat)}">
		<p class="tag-line side spot-tag">
			{kind === 'give' ? 'You give' : them === null ? 'Anyone gives' : `${name(them)} gives`}
		</p>
		<div class="chips">
			{#each b.lots as lot (lot)}
				<button
					class="chip dock-solid"
					aria-label="Take Lot {lot + 1} out"
					onclick={() => flip(kind, 'lots', lot)}
				>
					<Sym set={QS} of="lot" seat={pub.lots[lot].owner} size={14} />
					{lot + 1}
					<Icon name="close" size={12} />
				</button>
			{/each}
			{#each b.tiles as card (card)}
				{@const t = tradeOf(card)}
				{#if t !== null}
					<button
						class="chip dock-solid"
						aria-label="Take the {TRADES[t].name} tile out"
						onclick={() => flip(kind, 'tiles', card)}
					>
						<TradeTile trade={t} size="sm" />
						<Icon name="close" size={12} />
					</button>
				{/if}
			{/each}
			{#each b.trades as t, i (i)}
				<button
					class="chip dock-solid"
					aria-label="One {TRADES[t].name} tile fewer"
					onclick={() => stepTrade(t, -1)}
				>
					<span class="text-[0.65rem] text-ink-soft">any</span>
					<TradeTile trade={t} size="sm" />
					<Icon name="close" size={12} />
				</button>
			{/each}
		</div>
		{@render money(kind)}
	</section>
{/snippet}

{#snippet picker(kind: 'give' | 'take', seat: number)}
	{@const b = draft[kind]}
	{@const lots = lotsOf(seat)}
	{@const tiles = (pub.tiles[seat] ?? []).filter((t) => t.trade !== null)}
	<p class="tag-line dock-solid">Lots · {lots.length}</p>
	<div class="chips">
		{#each lots as lot (lot)}
			{@const shop = pub.lots[lot].shop}
			{@const on = b.lots.includes(lot)}
			<button
				class="lot-pick dock-solid"
				class:on
				data-tut="offer-{kind}-lot:{lot}"
				aria-pressed={on}
				aria-label="Lot {lot + 1}, {quarter(lot)}, {shopName(lot)}"
				style={shop !== null ? `--t: var(--trade-${shop})` : ''}
				onclick={() => flip(kind, 'lots', lot)}
			>
				{#if shop !== null}<span class="dot" aria-hidden="true"></span>{/if}
				{lot + 1}
			</button>
		{:else}
			<span class="none dock-solid">No lots</span>
		{/each}
	</div>
	<p class="tag-line dock-solid">Tiles · {tiles.length}</p>
	<div class="chips">
		{#each tiles as t (t.card)}
			{@const on = b.tiles.includes(t.card)}
			<button
				class="tile-pick"
				class:on
				data-tut="offer-{kind}-tile:{t.trade}"
				aria-pressed={on}
				aria-label="{TRADES[t.trade!].name} tile"
				onclick={() => flip(kind, 'tiles', t.card)}
			>
				<TradeTile trade={t.trade!} size="md" />
			</button>
		{:else}
			<span class="none dock-solid">No tiles</span>
		{/each}
	</div>
{/snippet}

{#snippet anyone()}
	<p class="tag-line dock-solid">Ask anyone for tiles of a trade</p>
	<ul class="asks">
		{#each TRADES as t (t.id)}
			{@const n = wanted(t.id)}
			<li class="trade-ask dock-solid" class:on={n > 0}>
				<button
					class="flex min-w-0 flex-1 items-center gap-1.5"
					aria-label="Ask for a {t.name} tile{n ? `, ${n} asked` : ''}"
					disabled={draft.take.trades.length >= 20}
					onclick={() => stepTrade(t.id, 1)}
				>
					<TradeTile trade={t.id} size="sm" count={Math.max(n, 1)} />
					<span class="min-w-0 truncate text-left text-xs font-medium">{t.name}</span>
				</button>
			</li>
		{/each}
	</ul>
{/snippet}

<div class="offer-form">
	<div class="partner dock-solid">
		<PartnerPicker seats={others} value={draft.to} {name} onpick={setPartner} />
	</div>
	<div class="sums">
		{@render summary('give')}
		{@render summary('take')}
	</div>
	<div class="tabs dock-solid" role="tablist" aria-label="Whose side to pick from">
		<button
			role="tab"
			data-tut="offer-side:give"
			aria-selected={side === 'give'}
			onclick={() => (side = 'give')}
		>
			Your side
		</button>
		<button
			role="tab"
			data-tut="offer-side:take"
			aria-selected={side === 'take'}
			onclick={() => (side = 'take')}
		>
			{them === null ? 'Ask anyone' : `${name(them)}’s side`}
		</button>
	</div>
	<div role="tabpanel">
		{#if side === 'give'}
			{@render picker('give', me)}
		{:else if them !== null}
			{@render picker('take', them)}
		{:else}
			{@render anyone()}
		{/if}
	</div>
</div>

<style>
	.offer-form {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.partner {
		border-radius: 0.75rem;
		padding: 0.35rem;
	}
	.sums {
		display: grid;
		gap: 0.4rem;
	}
	.sum {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		border-left: 3px solid var(--c);
		padding-left: 0.4rem;
	}
	.tag-line {
		align-self: flex-start;
		margin: 0.15rem 0 0;
		border-radius: 0.3rem;
		padding: 0 0.35rem;
		color: var(--ink-soft);
		font-size: 0.62rem;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}
	/* the seat's tag: its own ink (the plain label's soft ink would outrank spot-tag's) */
	.tag-line.side {
		padding: 0.1rem 0.4rem;
		color: var(--lit-ink);
		text-shadow: none;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.chip {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.25rem;
		border-radius: 0.6rem;
		border: 1px solid var(--line-strong);
		box-shadow: 0 0 0 1.5px var(--c);
		padding: 0 0.45rem;
		font-size: 0.8rem;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}
	/* in a narrow panel "of 423,000" drops under the stepper rather than run past its edge */
	.money {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.3rem;
	}
	.step {
		display: grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 0.6rem;
		border: 1px solid var(--line-strong);
	}
	.step:disabled {
		opacity: 0.45;
	}
	.purse {
		min-height: 2.75rem;
		cursor: text;
	}
	.purse,
	.of,
	.none {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		border-radius: 0.5rem;
		padding: 0.2rem 0.4rem;
		font-size: 0.78rem;
		font-weight: 600;
	}
	.of,
	.none {
		color: var(--ink-soft);
		font-weight: 500;
	}
	.tabs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.2rem;
		border-radius: 0.75rem;
		padding: 0.2rem;
	}
	.tabs button {
		min-height: 2.75rem;
		border-radius: 0.6rem;
		font-size: 0.8rem;
		font-weight: 650;
		color: var(--ink-soft);
	}
	/* solid ink: no paper halo on its letters (the dock's halo would smear them) */
	.tabs button[aria-selected='true'] {
		background: var(--ink);
		color: var(--surface);
		text-shadow: none;
	}
	.lot-pick {
		display: inline-flex;
		min-width: 2.75rem;
		height: 2.75rem;
		align-items: center;
		justify-content: center;
		gap: 0.3rem;
		border-radius: 0.6rem;
		border: 1px solid var(--line-strong);
		padding: 0 0.5rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.lot-pick .dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 0.2rem;
		background: var(--t);
	}
	.lot-pick.on,
	.trade-ask.on {
		border-color: var(--accent);
		box-shadow: 0 0 0 1.5px var(--accent);
	}
	.tile-pick {
		border-radius: 0.875rem;
		padding: 2px;
		box-shadow: 0 0 0 2px transparent;
	}
	.tile-pick.on {
		box-shadow: 0 0 0 2.5px var(--accent);
	}
	.asks {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.3rem;
	}
	.trade-ask {
		display: flex;
		min-height: 2.75rem;
		align-items: center;
		border-radius: 0.6rem;
		border: 1px solid var(--line);
		padding: 0.2rem 0.3rem;
	}
</style>
