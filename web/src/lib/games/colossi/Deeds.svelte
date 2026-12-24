<!-- The three things a card can do, in the bar: build it, raise the next stage with it, or sell it.
     Always there on your pick, waiting for a card; then each says what it costs, or why it can't be. -->
<script lang="ts">
	import ActMark from '#lib/design/ActMark.svelte';
	import type { Offer, PrivateView } from '#lib/engine/colossi.js';
	import type { Choice } from './choice.svelte.js';
	import { building } from './data.js';
	import Goods from './Goods.svelte';
	import Mark from './Mark.svelte';
	import type { Deed } from './marks.js';
	import type { CoSymbol } from './symbols.js';
	import { coinsText, whyNot } from './words.js';

	interface Props {
		choice: Choice;
		priv: PrivateView;
		/** The next stage's number, from 1; null when the monument is finished. */
		stage: number | null;
		/** What a sale brings. */
		sale: number;
		busy?: boolean;
		/** A phone: the short names. */
		tight?: boolean;
	}
	let { choice, priv, stage, sale, busy = false, tight = false }: Props = $props();
	const held = $derived(choice.held);
	const b = $derived(held?.building != null ? building(held.building) : null);
	const deeds = $derived<{ id: Deed; of: CoSymbol; name: string; offer: Offer | null }[]>([
		{
			id: 'build',
			of: b?.family ?? 'civic',
			name: b && !tight ? `Build ${b.name}` : 'Build',
			offer: held?.offer ?? null
		},
		{
			id: 'raise',
			of: 'stage',
			name: stage === null ? 'Monument' : tight ? `Stage ${stage}` : `Raise stage ${stage}`,
			offer: b && stage !== null ? priv.raise : null
		},
		{ id: 'sell', of: 'coin', name: 'Sell', offer: null }
	]);
	const price = (id: Deed) => {
		const way = choice.paying(id);
		if (!way || way.means !== 'paid') return 0;
		return way.pay.left + way.pay.right + (id === 'build' ? (b?.coins ?? 0) : 0);
	};
</script>

<div class="deeds" class:tight data-tut="turn">
	{#each deeds as d (d.id)}
		{@const can = choice.marks.deeds.has(d.id)}
		{@const no = d.offer && whyNot(d.offer)}
		<button
			class="deed"
			class:main={d.id === 'build' && can}
			disabled={!can || busy}
			data-tut="deed:{d.id}"
			title={no ?? undefined}
			onclick={() => choice.do(d.id)}
		>
			{#if !tight}<Mark of={d.of} size={24} label="" />{/if}
			<span class="what">
				<b>{d.name}</b>
				<small class:no={!!no}>
					{#if d.id === 'sell'}+{coinsText(sale)}
					{:else if no && d.offer}
						{#if d.offer.twin}You have one
						{:else if d.offer.missing.some(Boolean)}
							{tight ? 'No' : 'Can’t get'}<Goods cost={d.offer.missing} size={15} />
						{:else}{coinsText(d.offer.short)} short{/if}
					{:else if can}
						{#if price(d.id)}Pay {coinsText(price(d.id))}{:else}Free{/if}
					{:else if stage === null && d.id === 'raise'}Finished
					{:else}Pick a card{/if}
				</small>
			</span>
			{#if can && !busy}<ActMark radius={10} inset={d.id === 'build' ? 3 : 0} long />{/if}
		</button>
	{/each}
</div>

<style>
	/* the same size whatever they say, so nothing moves as you try one card after another */
	.deeds {
		display: grid;
		grid-template-columns:
			clamp(14rem, 19vw, 17rem) clamp(9rem, 13vw, 12rem)
			clamp(7rem, 9vw, 9rem);
		gap: 0.7rem;
	}
	.tight {
		width: 100%;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
		padding: 3px;
	}
	.deed {
		position: relative;
		display: flex;
		min-width: 0;
		min-height: 2.9rem;
		align-items: center;
		gap: 0.5rem;
		border-radius: 0.65rem;
		background: var(--surface);
		padding: 0.2rem 0.65rem;
		color: var(--ink);
		text-align: left;
		box-shadow: inset 0 0 0 1.5px var(--line-strong);
	}
	.deed:hover:not(:disabled) {
		background: var(--accent-soft);
	}
	.deed:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.deed:disabled {
		background: none;
		color: var(--ink-soft);
	}
	.deed:disabled > :global(.mark) {
		opacity: 0.5;
	}
	.main,
	.main:hover:not(:disabled) {
		background: var(--accent);
		color: var(--accent-ink);
		box-shadow: none;
	}
	.what {
		display: grid;
		min-width: 0;
		gap: 0.05rem;
	}
	b {
		overflow: hidden;
		font-size: 0.95rem;
		line-height: 1.2;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	small {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		font-size: 0.8125rem;
		line-height: 1.2;
		white-space: nowrap;
	}
	.no {
		color: var(--danger);
	}
	.tight .deed {
		padding: 0.15rem 0.5rem;
	}
	.tight b {
		font-size: 0.875rem;
	}
</style>
