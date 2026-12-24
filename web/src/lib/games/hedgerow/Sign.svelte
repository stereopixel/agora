<!-- The picture of a thing in a line of words, or beside a number: its painting, else its drawing. -->
<script lang="ts">
	import { useArt } from '#lib/skins/art.js';
	import { HS, hue, painted, signName, type Sign } from './symbols.js';

	interface Props {
		of: Sign;
		/** Its size in the text's own units. */
		size?: number;
		/** Read out; without it the picture is silent (its number is named elsewhere). */
		named?: boolean;
	}
	let { of, size = 1.35, named = false }: Props = $props();
	const art = useArt('hedgerow');
	const src = $derived(painted(of, art()));
	const glyph = $derived(HS.of[of].glyph);
	const habitat = $derived(of === 'copse' || of === 'meadow' || of === 'mere' ? of : null);
</script>

{#if src}
	<img
		class="sign"
		class:on-paper={of !== 'egg'}
		{src}
		alt={named ? signName(of) : ''}
		title={signName(of)}
		style:--s="{size}em"
		draggable="false"
	/>
{:else}
	<svg
		class="sign"
		class:on-paper={habitat}
		class:fill={glyph.fill}
		viewBox={glyph.viewBox}
		style:--s="{size}em"
		style:color={habitat ? hue(habitat) : undefined}
		role={named ? 'img' : undefined}
		aria-label={named ? signName(of) : undefined}
		aria-hidden={named ? undefined : 'true'}
	>
		<title>{signName(of)}</title>
		<path d={glyph.d} />
	</svg>
{/if}

<style>
	.sign {
		display: inline-block;
		width: var(--s);
		height: var(--s);
		flex: none;
		object-fit: contain;
		vertical-align: -0.28em;
	}
	/* where the ground is dark, a painting or a habitat sits on a light one (`--sign-plate`) */
	.on-paper {
		border-radius: 0.28em;
		background: var(--sign-plate, none);
	}
	svg {
		fill: none;
		stroke: currentColor;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-width: 2.2;
	}
	svg.fill {
		fill: currentColor;
		stroke: none;
	}
</style>
