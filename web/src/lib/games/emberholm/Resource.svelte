<!--
	A good as a small painted card (its round picture at `sm`), with an optional count in a pip. Shared by
	the bank, choices and the rules.
-->
<script lang="ts">
	import { GOOD_NAMES } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import { GOOD_VARS } from './symbols.js';
	import { paint } from './paint.js';

	const CARD_NAMES = ['lumber', 'brick', 'wool', 'grain', 'ore', 'paper', 'cloth', 'coin'];

	interface Props {
		resource: number;
		/** A number in the corner (how many). */
		count?: number | null;
		size?: 'sm' | 'md' | 'lg';
		/** Dimmed (none held). */
		faint?: boolean;
		class?: string;
	}
	let { resource, count = null, size = 'md', faint = false, class: klass = '' }: Props = $props();
	const px = $derived({ sm: 26, md: 40, lg: 52 }[size]);
	const art = useArt('emberholm');
	const src = $derived(
		size === 'sm' ? paint.res(art(), resource) : paint.card(art(), CARD_NAMES[resource])
	);
</script>

<span
	class="res {klass}"
	class:faint
	class:round={size === 'sm'}
	style="--w: {px}px; --c: var({GOOD_VARS[resource]})"
	title={GOOD_NAMES[resource]}
>
	<img {src} alt="" draggable="false" />
	{#if size !== 'sm'}
		<span class="res-name" aria-hidden="true">{GOOD_NAMES[resource]}</span>
	{/if}
	{#if count !== null}
		<span class="pip" class:sm={size === 'sm'}>{count}</span>
	{/if}
	<span class="sr-only">{count !== null ? `${count} ` : ''}{GOOD_NAMES[resource]}</span>
</span>

<style>
	.res {
		position: relative;
		display: inline-grid;
		width: var(--w);
		height: calc(var(--w) * 1.45);
		flex: none;
		place-items: center;
		border-radius: calc(var(--w) * 0.2);
		background: var(--c);
		box-shadow:
			0 0 0 1.5px rgb(30 22 14 / 0.55),
			0 1px 3px rgb(0 0 0 / 0.3);
	}
	.res.round {
		height: var(--w);
		border-radius: 999px;
	}
	.res img {
		width: 100%;
		height: 100%;
		border-radius: inherit;
		object-fit: cover;
	}
	.res-name {
		position: absolute;
		inset: 0 0 auto;
		padding: 0.12rem 0.1rem 0.35rem;
		border-radius: inherit;
		background: linear-gradient(180deg, rgb(12 16 26 / 0.88) 0%, transparent 100%);
		color: var(--on-night);
		font-size: clamp(0.48rem, calc(var(--w) * 0.19), 0.65rem);
		font-weight: 800;
		line-height: 1.05;
		text-align: center;
		text-shadow: 0 1px 2px rgb(0 0 0 / 0.9);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		pointer-events: none;
	}
	.res.faint {
		background: var(--surface);
	}
	.res.faint img {
		opacity: 0.35;
		filter: grayscale(0.6);
	}
	.pip {
		position: absolute;
		/* above the next card in a tight row */
		z-index: 1;
		right: -0.35rem;
		bottom: -0.35rem;
		display: grid;
		min-width: 1.25rem;
		height: 1.25rem;
		place-items: center;
		border-radius: 999px;
		background: var(--surface);
		box-shadow: 0 0 0 1.5px var(--c);
		padding: 0 0.3rem;
		color: var(--ink);
		font-size: 0.75rem;
		font-weight: 750;
		font-variant-numeric: tabular-nums;
	}
	.pip.sm {
		right: -0.3rem;
		bottom: -0.3rem;
		min-width: 1rem;
		height: 1rem;
		font-size: 0.65rem;
	}
</style>
