<!--
	@component
	One of a game's symbols (`symbols.ts`), drawn the same way everywhere: its painting in the seat's
	colour where it has one, else its glyph in `colour` (the seat's, or the ink). Decorative by
	default; pass `label` when nothing next to it says what it is.
-->
<script lang="ts" generics="K extends string">
	import { pic, type SymbolSet } from './symbols.js';

	interface Props {
		set: SymbolSet<K>;
		of: K;
		seat?: number | null;
		/** Pixels square. */
		size?: number;
		/** Glyph only, even where there is a painting (news pills, tiny chips). */
		flat?: boolean;
		label?: string;
		class?: string;
	}
	let { set, of, seat = null, size = 18, flat = false, label, class: klass = '' }: Props = $props();

	const sym = $derived(set.of[of]);
	const src = $derived(flat ? undefined : pic(set, of, seat));
	const colour = $derived(seat === null ? 'currentColor' : `var(--seat-${seat % 8})`);
</script>

{#if src}
	<img
		class="sym {klass}"
		{src}
		alt={label ?? ''}
		aria-hidden={label ? undefined : 'true'}
		width={size}
		height={size}
		style:max-height="{size}px"
		draggable="false"
	/>
{:else}
	<svg
		class="sym {klass}"
		class:fill={sym.glyph.fill}
		viewBox={sym.glyph.viewBox}
		width={size}
		height={size}
		style="--c: {colour}"
		role={label ? 'img' : undefined}
		aria-label={label}
		aria-hidden={label ? undefined : 'true'}
	>
		<path d={sym.glyph.d} />
	</svg>
{/if}

<style>
	.sym {
		display: inline-block;
		flex: none;
		vertical-align: middle;
		object-fit: contain;
	}
	svg.sym {
		fill: none;
		stroke: var(--c);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	svg.sym.fill {
		fill: var(--c);
		stroke: none;
	}
</style>
