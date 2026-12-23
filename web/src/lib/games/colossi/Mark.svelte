<!-- One of Colossi's things (`symbols.ts`) as its painted mark, with its number beside it. -->
<script lang="ts">
	import { useArt } from '#lib/skins/art.js';
	import { FAMILY_NAMES } from './data.js';
	import { paint } from './paint.js';
	import { CS, type CoSymbol } from './symbols.js';

	interface Props {
		of: CoSymbol;
		size?: number;
		/** Beside it, bold. */
		n?: number | string;
		/** Said for it; nothing when the words are next to it. */
		label?: string;
	}
	let { of, size = 18, n, label }: Props = $props();
	const art = useArt('colossi');
	const said = $derived(label ?? (n === undefined ? CS.of[of].name[0] : ''));
	/** Small, a painted mark turns to mud, or sinks into a slab of its own colour: there it is drawn,
	 *  light on its ground with a light ring. The goods and the coin stay painted: they read. */
	const GROUNDS: Partial<Record<CoSymbol, string>> = {
		point: 'var(--co-laurel)',
		strength: 'var(--co-war)',
		stage: 'var(--co-stage)',
		victory: 'var(--co-victory)',
		stars: 'var(--co-learning)',
		numbers: 'var(--co-learning)',
		healing: 'var(--co-learning)'
	};
	const FAMILIES: readonly string[] = Object.keys(FAMILY_NAMES);
	const family = $derived(FAMILIES.includes(of));
	const ground = $derived(size >= 28 ? undefined : family ? `var(--co-${of})` : GROUNDS[of]);
</script>

<span class="mark" title={label ?? CS.of[of].name[0]}>
	{#if ground}
		<svg
			viewBox="0 0 24 24"
			width={size}
			height={size}
			role="img"
			aria-label={said || undefined}
			aria-hidden={!said}
		>
			{#if family}<rect x="1" y="1" width="22" height="22" rx="4" fill={ground} />
			{:else}<circle cx="12" cy="12" r="11" fill={ground} />{/if}
			<path d={CS.of[of].glyph.d} transform="translate(5 5) scale(0.583)" />
		</svg>
	{:else}
		<img src={paint.mark(of, art())} alt={said} width={size} height={size} draggable="false" />
	{/if}{#if n !== undefined}<b class="num">{n}</b>{/if}
</span>

<style>
	.mark {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.15em;
		line-height: 1;
	}
	svg {
		flex: none;
	}
	circle,
	rect {
		stroke: var(--co-on);
		stroke-width: 1.6;
	}
	path {
		fill: var(--co-on);
	}
	img {
		flex: none;
		object-fit: contain;
	}
</style>
