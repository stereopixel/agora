<!--
	A face-down pile in someone's hand: a small fan of backs with the count, so "5 cards" reads at
	a glance like a hand across the table.
-->
<script lang="ts">
	import type { MatPile } from './mat.js';

	interface Props {
		pile: MatPile;
		size?: 'sm' | 'md';
	}
	let { pile, size = 'sm' }: Props = $props();
	const shown = $derived(Math.min(pile.count, 5));
</script>

<span class="pile {size}" title="{pile.count} {pile.label}">
	<span class="fan" style="--n: {Math.max(shown, 1)}" aria-hidden="true">
		{#each Array(Math.max(shown, 1)) as _, i (i)}
			<span class="back {pile.tone}" class:none={pile.count === 0} style="--i: {i}"></span>
		{/each}
	</span>
	<span class="n">{pile.count}</span>
	<span class="sr-only">{pile.label}</span>
</span>

<style>
	.pile {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		--w: 0.8rem;
		--step: 0.28rem;
	}
	.pile.md {
		--w: 1.05rem;
		--step: 0.36rem;
	}
	.fan {
		position: relative;
		display: inline-block;
		width: calc(var(--w) + (var(--n) - 1) * var(--step));
		height: calc(var(--w) * 1.4);
	}
	.back {
		position: absolute;
		top: 0;
		left: calc(var(--i) * var(--step));
		width: var(--w);
		height: calc(var(--w) * 1.4);
		border-radius: 0.18rem;
		background: linear-gradient(135deg, var(--back-a), var(--back-b));
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.35),
			0 0 0 1px var(--line-strong),
			0 1px 1.5px rgb(0 0 0 / 0.2);
		rotate: calc((var(--i) - (var(--n) - 1) / 2) * 5deg);
		transform-origin: 50% 120%;
	}
	/* a plain back with a small emblem, so it reads as a card, not a gap */
	.back.alt {
		background: radial-gradient(circle, var(--ink-soft) 0 14%, transparent 16%) var(--surface-2);
		box-shadow:
			inset 0 0 0 2px var(--surface),
			inset 0 0 0 3px var(--line-strong),
			0 0 0 1px var(--line-strong),
			0 1px 1.5px rgb(0 0 0 / 0.2);
	}
	.back.none {
		background: transparent;
		box-shadow: inset 0 0 0 1px var(--line-strong);
		opacity: 0.6;
	}
	.n {
		font-size: 0.85rem;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}
	.md .n {
		font-size: 0.95rem;
	}
</style>
