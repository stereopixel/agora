<!--
	What something costs, as the cards you pay: one picture per card, so a new player can count
	them. The ones you lack are softly greyed, never so far that you can't tell what they are
	(docs/ui-standard.md, Lessons). `counted`: one picture per good with "2/3" on it, where many
	of one good are owed (a city track's level). `small`: inside a button.
-->
<script lang="ts">
	import { GOOD_NAMES, countsText, type Counts } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import { paint } from './paint.js';

	interface Props {
		cost: readonly number[];
		have: Counts;
		counted?: boolean;
		small?: boolean;
	}
	let { cost, have, counted = false, small = false }: Props = $props();
	const art = useArt('emberholm');
	const cards = $derived(
		cost.flatMap((n, r) =>
			!n
				? []
				: counted
					? [{ r, ok: have[r] >= n, label: `${Math.min(have[r], n)}/${n}` }]
					: Array.from({ length: n }, (_, k) => ({ r, ok: have[r] > k, label: '' }))
		)
	);
</script>

<span class="pays" class:small role="img" aria-label="Costs {countsText([...cost] as Counts)}">
	{#each cards as c, i (i)}
		<span class="pay" class:ok={c.ok} title={GOOD_NAMES[c.r]}>
			<img src={paint.good(art(), c.r)} alt="" draggable="false" />
			{#if c.label}<b class="num">{c.label}</b>{/if}
		</span>
	{/each}
</span>

<style>
	.pays {
		display: inline-flex;
		flex: none;
		gap: 0.22rem;
	}
	.pay {
		position: relative;
		width: var(--pay-w, 1.95rem);
		height: var(--pay-h, 2.35rem);
		flex: none;
		overflow: hidden;
		border: 2px solid var(--ink);
		border-radius: 0.35rem;
		background: var(--card-scrim);
		transition: opacity 0.2s;
	}
	.pay:not(.ok) {
		opacity: 0.62;
	}
	.pay:not(.ok) img {
		filter: grayscale(0.45);
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 50% 62%;
		transform: scale(1.35);
		transform-origin: 50% 62%;
	}
	b {
		position: absolute;
		inset: auto 0 0;
		background: var(--card-scrim);
		color: var(--card-ink);
		font-size: 0.7rem;
		line-height: 0.95rem;
		text-align: center;
	}
	.small {
		gap: 0.15rem;
	}
	.small .pay {
		width: 1.6rem;
		height: 1.6rem;
	}
</style>
