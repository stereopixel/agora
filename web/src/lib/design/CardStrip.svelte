<!--
	Shared 1-line compact card strip for choosers, play areas, discard piles, and Ashfleet progress
	cards. Replaces duplicated `paper-sm` implementations across Briarwood, Driftwake, and Emberholm.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		name: string;
		/** Optional painted thumbnail URL. */
		thumb?: string | null;
		/** Accent border colour (CSS colour or token). */
		tone?: string;
		/** Playable glow highlight. */
		glow?: boolean;
		/** Muted / unplayable state. */
		dim?: boolean;
		/** Selected state. */
		selected?: boolean;
		/** Optional leading icon/glyph snippet. */
		lead?: Snippet;
		/** Optional trailing metadata (cost, count, status). */
		trail?: Snippet;
		/** Interactive when provided. */
		onclick?: () => void;
		disabled?: boolean;
		label?: string;
		class?: string;
	}

	let {
		name,
		thumb = null,
		tone = 'var(--accent)',
		glow = false,
		dim = false,
		selected = false,
		lead,
		trail,
		onclick,
		disabled = false,
		label,
		class: klass = ''
	}: Props = $props();
</script>

<svelte:element
	this={onclick ? 'button' : 'div'}
	type={onclick ? 'button' : undefined}
	role={onclick ? undefined : 'group'}
	class="strip {klass}"
	class:interactive={!!onclick}
	class:glow
	class:dim
	class:selected
	style:--tone={tone}
	aria-label={label ?? name}
	{disabled}
	{onclick}
>
	{#if thumb}
		<img src={thumb} alt="" class="thumb" draggable="false" />
	{/if}
	{#if lead}
		<span class="lead">{@render lead()}</span>
	{/if}
	<span class="name">{name}</span>
	{#if trail}
		<span class="trail">{@render trail()}</span>
	{/if}
</svelte:element>

<style>
	.strip {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-width: 0;
		min-height: 2rem;
		padding: 0.2rem 0.5rem 0.2rem 0.4rem;
		border-radius: 0.45rem;
		background: var(--plate-sunk, var(--night, var(--surface)));
		color: var(--on-plate, var(--on-night, var(--ink)));
		border: 1px solid color-mix(in srgb, var(--tone) 55%, var(--plate-line, var(--line)));
		border-left: 3.5px solid var(--tone);
		box-shadow: var(--shadow-card, 0 1px 3px rgb(0 0 0 / 0.35));
		font-size: 0.75rem;
		font-weight: 650;
		text-align: left;
		transition:
			border-color 0.15s,
			box-shadow 0.15s,
			transform 0.12s;
	}
	.strip.interactive {
		cursor: pointer;
	}
	.strip.interactive:hover:not(:disabled) {
		border-color: var(--accent);
	}
	.strip.interactive:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.strip.glow {
		border-color: var(--accent);
		box-shadow:
			0 0 0 1px color-mix(in oklab, var(--accent) 55%, transparent),
			0 0 12px color-mix(in oklab, var(--accent) 40%, transparent);
	}
	.strip.selected {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.strip.dim {
		opacity: 0.55;
	}
	.thumb {
		width: 1.25rem;
		height: 1.25rem;
		flex: none;
		border-radius: 0.2rem;
		object-fit: cover;
		object-position: top;
		border: 1px solid color-mix(in srgb, var(--tone) 55%, transparent);
	}
	.lead {
		display: inline-flex;
		flex: none;
		align-items: center;
	}
	.name {
		min-width: 0;
		flex: 1;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.trail {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.25rem;
	}
</style>
