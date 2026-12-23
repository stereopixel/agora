<!-- A card as one line: its colour, a small mark and its name (what a choice is about, a played pile). -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		name: string;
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
		class?: string;
	}

	let {
		name,
		tone = 'var(--accent)',
		glow = false,
		dim = false,
		selected = false,
		lead,
		class: klass = ''
	}: Props = $props();
</script>

<div
	class="strip {klass}"
	class:glow
	class:dim
	class:selected
	style:--tone={tone}
	role="group"
	aria-label={name}
>
	{#if lead}<span class="lead">{@render lead()}</span>{/if}
	<span class="name">{name}</span>
</div>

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
</style>
