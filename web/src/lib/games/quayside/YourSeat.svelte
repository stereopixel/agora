<!--
	Your own card on a wide screen: your money, a year's income by your name, what the trade in hand
	moves under it, and your businesses under a rule.
-->
<script lang="ts">
	import { panelOf } from '#lib/design/table/panel.js';
	import { litStyle } from '#lib/design/table/seats.js';
	import type { Spotlight } from '#lib/design/table/spotlight.svelte.js';
	import YourCard from '#lib/design/table/YourCard.svelte';
	import { marksShort, type PublicView } from '#lib/engine/quayside.js';
	import type { TableWatch } from '../watch.svelte.js';
	import type { matFor } from './mat.js';
	import MyBusinesses from './MyBusinesses.svelte';
	import { qsPic } from './symbols.js';

	interface Props {
		pub: PublicView;
		watch: TableWatch;
		mat: ReturnType<typeof matFor>;
		spot: Spotlight;
		compact: boolean;
		turn: boolean;
		/** Your lots are lit on the board. */
		showing: boolean;
		onshow: () => void;
	}
	let { pub, watch, mat, spot, compact, turn, showing, onshow }: Props = $props();
	const me = $derived(watch.me);
	/** Your purse in the trade. */
	const purse = $derived.by(() => {
		const l = spot.of('money', me);
		return l?.n
			? { seat: l.seat, text: `${l.role === 'give' ? 'Give' : 'Get'} ${marksShort(l.n)}` }
			: null;
	});
</script>

<YourCard
	{...panelOf(mat)}
	avatar={watch.avatar(me)}
	profile={watch.publicProfile(me)}
	{compact}
	portrait={qsPic('lot', me)}
	{turn}
	{onshow}
	{showing}
>
	{#snippet note()}
		<span class="a-year num">+{marksShort(pub.income[me] ?? 0)}/yr</span>
	{/snippet}
	{#snippet under()}
		<!-- the line keeps its height, so a trade's tag moves nothing -->
		<small aria-hidden="true">&nbsp;</small>
		<!-- where what a story earns you lands: on that line, clear of the money above it -->
		<i class="earned" data-earned aria-hidden="true"></i>
		{#if purse}<span class="moves spot-tag" style={litStyle(purse.seat)}>{purse.text}</span>{/if}
	{/snippet}
	{#if pub.businesses.some((b) => b.owner === me)}
		<div data-tut="my-businesses"><MyBusinesses {pub} {me} titled /></div>
	{/if}
</YourCard>

<style>
	.a-year {
		flex: none;
		font-size: 0.85rem;
		font-weight: 750;
		color: var(--on-plate-good);
	}
	.earned {
		position: absolute;
		right: 0;
		bottom: -0.4rem;
		width: 1px;
		height: 1px;
	}
	.moves {
		position: absolute;
		right: 0;
		bottom: 0;
		padding: 0.05rem 0.35rem;
		font-size: 0.68rem;
		line-height: 1.2;
		white-space: nowrap;
	}
</style>
