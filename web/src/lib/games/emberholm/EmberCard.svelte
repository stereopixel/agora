<!--
	An Emberholm card (Option E3 — Top Title + Frosted Bottom Effect Box, powered by shared
	`ArtCard`): full-bleed 2:3 medieval painting with centered category & bold title over a top
	scrim, optional floating count medallion top-right, and a dark frosted glass effect box at
	the bottom (for Development and Ashfleet Progress cards).
-->
<script lang="ts">
	import ArtCard from '#lib/design/ArtCard.svelte';

	interface Props {
		art: string;
		name: string;
		/** Category tag above the title ("Resource", "Development", "Trade", etc.). */
		kind?: string;
		/** Gameplay effect text shown in the bottom frosted box (omitted on plain resources). */
		text?: string;
		/** Accent tone CSS color / var. */
		tone?: string;
		/** Optional count badge in the top-right corner (for resource cards). */
		count?: number | null;
		/** Muted / unplayable state. */
		dim?: boolean;
		/** Accessible label. */
		label?: string;
		class?: string;
	}

	let {
		art,
		name,
		kind = '',
		text = '',
		tone = 'var(--accent)',
		count = null,
		dim = false,
		label,
		class: klass = ''
	}: Props = $props();
</script>

<div class="eh-card size-full {klass}" style:--tone={tone}>
	<ArtCard
		{art}
		artPos="50% 18%"
		frame="split"
		{tone}
		scrim="12 16 26"
		{dim}
		label={label ?? (text ? `${name}: ${text}` : name)}
	>
		{#snippet topRight()}
			{#if count !== null}
				<span class="e-count num">{count}</span>
			{/if}
		{/snippet}
		{#snippet header()}
			{#if kind}<span class="sub">{kind}</span>{/if}
			<span class="title">{name}</span>
		{/snippet}
		{#snippet footer()}
			{#if text}
				<div class="bot-fx">{text}</div>
			{/if}
		{/snippet}
	</ArtCard>
</div>

<style>
	.e-count {
		min-width: clamp(1.15rem, 22cqw, 1.65rem);
		height: clamp(1.15rem, 22cqw, 1.65rem);
		padding: 0 0.35rem;
		border-radius: 999px;
		background: rgb(15 18 28 / 0.92);
		border: 1.5px solid var(--accent);
		color: var(--on-night, #fff);
		font-size: clamp(0.66rem, 13cqw, 0.85rem);
		font-weight: 800;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.65);
	}
	.sub {
		font-size: clamp(0.5rem, 8.5cqw, 0.62rem);
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: color-mix(in srgb, var(--accent) 68%, var(--on-night, #fff));
		text-shadow: 0 1px 3px rgb(0 0 0 / 0.9);
		line-height: 1.05;
	}
	.title {
		max-width: 100%;
		font-size: clamp(0.68rem, 14cqw, 0.98rem);
		font-weight: 800;
		line-height: 1.12;
		color: var(--on-night, #fff);
		text-shadow: 0 1px 4px rgb(0 0 0 / 0.95);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.bot-fx {
		width: 100%;
		padding: 0.3rem 0.42rem;
		border-radius: 0.48rem;
		background: rgb(12 16 26 / 0.88);
		border: 1px solid color-mix(in srgb, var(--tone) 60%, rgb(255 255 255 / 0.2));
		font-size: clamp(0.58rem, 9.8cqw, 0.75rem);
		line-height: 1.24;
		color: var(--on-night, #f1f5f9);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	@container (max-width: 96px) {
		.sub,
		.bot-fx {
			display: none;
		}
		.title {
			font-size: clamp(0.62rem, 16cqw, 0.82rem);
		}
	}
</style>
