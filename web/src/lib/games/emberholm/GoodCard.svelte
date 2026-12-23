<!--
	A good as its painted card, name written across the top: in your hand (with how many you hold in
	the corner), and as a choice in the trade panel (`pick`, with how many are picked). The same
	picture everywhere a good is shown (docs/ui-standard.md, one symbol per thing).
-->
<script lang="ts">
	import GameCard from '#lib/design/GameCard.svelte';
	import { litStyle } from '#lib/design/table/seats.js';
	import { GOOD_NAMES } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import ChangePip, { type Change } from './ChangePip.svelte';
	import { paint } from './paint.js';

	interface Props {
		r: number;
		/** The count in the corner (null: none shown). */
		n: number | null;
		/** You have none, or can't choose it: the picture steps back. */
		off?: boolean;
		/** In the trade panel: shorter, its count centred. */
		pick?: boolean;
		/** A trade touches it: ringed in whose colour, with what moves ("Give 2"). */
		lit?: { seat: number; text: string } | null;
		/** It just changed. */
		change?: Change | null;
	}
	let { r, n, off = false, pick = false, lit = null, change = null }: Props = $props();
	const art = useArt('emberholm');
</script>

<span class="good" class:off class:pick class:lit={!!lit} style={lit ? litStyle(lit.seat) : ''}>
	<GameCard fill art={paint.good(art(), r)} pos="50% 58%" name={GOOD_NAMES[r]} />
	{#if n !== null}<b class="n num">{n}</b>{/if}
	{#if lit}<span class="tag spot-tag">{lit.text}</span>{/if}
	{#if change}<ChangePip {change} />{/if}
</span>

<style>
	.good {
		--card-rim: 2px;
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0.7rem;
	}
	.off :global(.art) {
		filter: grayscale(0.85);
		opacity: 0.4;
	}
	.n {
		position: absolute;
		right: -0.25rem;
		bottom: -0.25rem;
		min-width: 1.6rem;
		border: 2px solid var(--surface);
		border-radius: 99px;
		background: var(--ink);
		color: var(--surface);
		font-size: 0.95rem;
		line-height: 1.4rem;
		text-align: center;
		text-shadow: none;
	}
	.off .n {
		background: var(--surface-2);
		color: var(--ink-soft);
	}
	.pick .n {
		right: 50%;
		bottom: 0.15rem;
		border: 0;
		background: var(--surface);
		color: var(--ink);
		translate: 50% 0;
	}
	.lit {
		outline: 3px solid var(--lit);
		outline-offset: 1px;
	}
	.tag {
		position: absolute;
		bottom: 1.45rem;
		left: 0.15rem;
		padding: 0 0.3rem;
		font-size: 0.7rem;
		line-height: 1.1rem;
	}
</style>
