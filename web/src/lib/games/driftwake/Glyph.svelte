<!--
	A Driftwake glyph on a 24 grid: a requirement (and the cards that meet it), a miss, a hazard
	die, Prestige or Credits. Drawn in `currentColor` unless `tone` colours it by its requirement.
-->
<script lang="ts" module>
	import type { Glyph as GlyphShape } from '#lib/design/table/mat.js';
	import { DW } from './symbols.js';

	export type GlyphName = keyof typeof DW.of;
</script>

<script lang="ts">
	interface Props {
		name: GlyphName;
		size?: number;
		/** Colour it by its own token (`--dw-<name>`) instead of the text colour. */
		tone?: boolean;
		class?: string;
	}
	let { name, size = 16, tone = false, class: klass = '' }: Props = $props();
	const glyph = $derived<GlyphShape>(DW.of[name].glyph);
	const color = $derived(
		tone
			? name === 'hazard'
				? 'var(--dw-hazard)'
				: name === 'prestige'
					? 'var(--dw-prestige)'
					: ['credits', 'bonus', 'card', 'part', 'objective'].includes(name)
						? 'currentColor'
						: `var(--dw-${name})`
			: 'currentColor'
	);
</script>

<svg
	viewBox="0 0 24 24"
	width={size}
	height={size}
	class="shrink-0 {klass}"
	aria-hidden="true"
	style:color
>
	<path
		d={glyph.d}
		fill={glyph.fill ? 'currentColor' : 'none'}
		stroke="currentColor"
		stroke-width={glyph.fill ? 1 : 1.8}
		stroke-linecap="round"
		stroke-linejoin="round"
	/>
</svg>
