<!-- What to do with the picked card: build it, raise the next stage with it, or sell it. Each is one
     button; where it can be paid in different ways, the ways stand under it to choose from. -->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import type { PrivateView } from '#lib/engine/colossi.js';
	import type { Choice } from './choice.svelte.js';
	import { building, type Stage } from './data.js';
	import Effects from './Effects.svelte';
	import Goods from './Goods.svelte';
	import Mark from './Mark.svelte';
	import type { Deed, Way } from './marks.js';
	import { coinsText, payText, whyNot, type Names } from './words.js';

	interface Props {
		choice: Choice;
		priv: PrivateView;
		/** The next stage of your monument; null when it is finished. */
		stage: Stage | null;
		/** Its number, from 1. */
		stageNo: number;
		/** What a sale brings. */
		sale: number;
		names: Names;
		busy?: boolean;
		/** Beside the hand on a wide screen: lower rows. */
		beside?: boolean;
	}
	let { choice, priv, stage, stageNo, sale, names, busy = false, beside = false }: Props = $props();
	const held = $derived(choice.held);
	const b = $derived(held?.building != null ? building(held.building) : null);
	const total = (w: Way) => w.pay.left + w.pay.right;
	const paid = (w: Way | null, bank: number, needs = true): string => {
		if (!w) return '';
		if (w.means === 'gift') return 'Free: your master builders';
		if (w.means === 'chained') return `Free with ${b?.after}`;
		const from = [
			...(bank ? [`${coinsText(bank)} to the bank`] : []),
			...(total(w) ? [payText(w.pay, names)] : [])
		];
		return from.join(', ') || (needs ? 'From your own goods' : 'Free');
	};
	const short = (w: Way) =>
		w.means !== 'paid'
			? w.means === 'gift'
				? 'Master builders'
				: 'Free'
			: [
					w.pay.left ? `${w.pay.left} ${names.left}` : '',
					w.pay.right ? `${w.pay.right} ${names.right}` : ''
				]
					.filter(Boolean)
					.join(' + ') || 'Own goods';
</script>

{#snippet ways(deed: Deed)}
	{@const every = choice.ways(deed)}
	{@const plain = choice.plain(deed)}
	{@const all = choice.more ? every : every.slice(0, plain)}
	{#if all.length > 1}
		<div class="ways" role="radiogroup" aria-label="How to pay">
			{#each all as w, i (i)}
				<button
					role="radio"
					aria-checked={choice.way[deed] === i}
					data-tut="way:{deed}:{i}"
					onclick={() => (choice.way[deed] = i)}
				>
					{short(w)}
				</button>
			{/each}
		</div>
	{/if}
	{#if !choice.more && every.length > plain}
		<button class="more" onclick={() => (choice.more = true)}>
			{every[0].means === 'chained' ? 'Pay for it instead' : 'Dearer ways to pay'}
		</button>
	{/if}
{/snippet}

{#snippet deed(id: Deed, title: string, line: string)}
	{@const can = choice.marks.deeds.has(id)}
	<button
		class="deed"
		class:off={!can}
		disabled={!can || busy}
		data-tut="deed:{id}"
		onclick={() => choice.do(id)}
	>
		<span class="what">
			<b>{title}</b>
			{#if id === 'raise' && stage}<Effects effects={stage.effects} size={18} />{/if}
			{#if id === 'sell'}<Mark of="coin" size={18} n="+{sale}" label="" />{/if}
		</span>
		{#if line}<small>{line}</small>{/if}
		{#if id === 'raise' && stage && !can}<Goods
				cost={stage.cost}
				missing={priv.raise?.missing}
				size={16}
			/>{/if}
		{#if can}<ActMark radius={10} inset={0} long />{/if}
	</button>
	{@render ways(id)}
{/snippet}

<div class="turn" class:beside data-tut="turn">
	{#if held && b}
		{@const no = held.offer && whyNot(held.offer)}
		{@render deed(
			'build',
			`Build ${b.name}`,
			no ?? paid(choice.paying('build'), b.coins, b.cost.some(Boolean))
		)}
		<span class="or">or</span>
		{#if stage}
			{@render deed(
				'raise',
				`Raise stage ${stageNo}`,
				(priv.raise && whyNot(priv.raise)) ?? paid(choice.paying('raise'), 0)
			)}
			<span class="or">or</span>
		{/if}
		{@render deed('sell', 'Sell it', '')}
	{/if}
</div>

<style>
	.turn {
		display: flex;
		min-width: 0;
		height: 100%;
		flex-direction: column;
		justify-content: center;
		gap: 0.25rem;
	}
	.deed {
		position: relative;
		display: grid;
		width: 100%;
		min-height: 2.75rem;
		align-content: center;
		gap: 0.1rem;
		border-radius: 0.65rem;
		background: var(--surface);
		padding: 0.35rem 0.7rem;
		text-align: left;
	}
	.deed:hover:not(:disabled) {
		background: var(--accent-soft);
	}
	.deed:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.off {
		border: 1.5px solid var(--line);
		background: none;
		color: var(--ink-soft);
	}
	.what {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.1rem 0.5rem;
	}
	b {
		font-size: 0.95rem;
		line-height: 1.2;
	}
	small {
		font-size: 0.8125rem;
		line-height: 1.25;
	}
	.or {
		align-self: center;
		color: var(--ink-soft);
		font: 700 0.75rem/1 var(--font-mono);
		text-transform: uppercase;
	}
	.ways {
		display: flex;
		flex-wrap: wrap;
		gap: 0.3rem;
	}
	.ways button {
		min-height: 2.75rem;
		flex: 1;
		border: 1.5px solid var(--line-strong);
		border-radius: 0.55rem;
		padding: 0.15rem 0.5rem;
		font-size: 0.8125rem;
		font-weight: 650;
		line-height: 1.15;
	}
	.ways button[aria-checked='true'] {
		border-color: var(--ink);
		background: var(--ink);
		color: var(--bg);
	}
	.more {
		min-height: 2.75rem;
		align-self: flex-start;
		color: var(--ink-soft);
		font-size: 0.8125rem;
		text-decoration: underline;
	}
	.beside .more {
		min-height: 1.5rem;
	}
	.beside .ways button {
		min-height: 1.9rem;
	}
	.beside .deed {
		min-height: 2.5rem;
		padding-block: 0.25rem;
	}
</style>
