<!--
	An Emberholm card (Option E3 — Top Title + Frosted Bottom Effect Box, powered by shared
	`ArtCard`): full-bleed 2:3 medieval painting with centered category & bold title over a top
	scrim, optional floating count medallion top-right, status badge top-left ("New", "VP"),
	and a dark frosted glass effect box at the bottom (for Development and Ashfleet Progress cards).
-->
<script lang="ts">
	import ArtCard from '#lib/design/ArtCard.svelte';

	interface Props {
		art: string;
		art2x?: string | null;
		name: string;
		/** Category tag above the title ("Resource", "Development", "Trade", etc.). */
		kind?: string;
		/** Gameplay effect text shown in the bottom frosted box (omitted on plain resources). */
		text?: string;
		/** Accent tone CSS color / var. */
		tone?: string;
		/** Optional count badge in the top-right corner (for resource cards). */
		count?: number | null;
		/** Optional status pill in the top-left corner ("New", "VP"). */
		badge?: string | null;
		/** Playable glow ring. */
		glow?: boolean;
		/** Selected outline. */
		selected?: boolean;
		/** Muted / unplayable state. */
		dim?: boolean;
		/** Compact hand/sidebar mode: shows painted art and name only (full text shows on inspect). */
		compact?: boolean;
		/** Accessible label. */
		label?: string;
		class?: string;
	}

	let {
		art,
		art2x = null,
		name,
		kind = '',
		text = '',
		tone = 'var(--accent)',
		count = null,
		badge = null,
		glow = false,
		selected = false,
		dim = false,
		compact = false,
		label,
		class: klass = ''
	}: Props = $props();
</script>

<div class="eh-card size-full {klass}">
	<ArtCard
		{art}
		{art2x}
		artPos="50% 18%"
		frame="split"
		{tone}
		scrim="12 16 26"
		{badge}
		{glow}
		{selected}
		{dim}
		label={label ?? (text ? `${name}: ${text}` : name)}
	>
		{#snippet topRight()}
			{#if count !== null}
				<span class="ac-pill num">{count}</span>
			{/if}
		{/snippet}
		{#snippet header()}
			{#if kind && !compact}<span class="ac-sub">{kind}</span>{/if}
			<span class="ac-title">{name}</span>
		{/snippet}
		{#snippet footer()}
			{#if text && !compact}
				<div class="ac-fx-box">{text}</div>
			{/if}
		{/snippet}
	</ArtCard>
</div>
