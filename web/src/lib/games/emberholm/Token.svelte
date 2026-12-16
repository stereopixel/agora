<!--
	A number token in map units: the painted disc at (x, y), its number, and a dot for each way two
	dice roll it. 6 and 8 are red. Drawn inside an SVG (the island, a rulebook picture).
-->
<script lang="ts">
	import { pips } from '#lib/engine/emberholm.js';
	import { useArt } from '#lib/skins/art.js';
	import { paint, placed } from './paint.js';

	let { x, y, n }: { x: number; y: number; n: number } = $props();
	const art = useArt('emberholm');
	const hot = $derived(n === 6 || n === 8);
	const dots = $derived(pips(n));
</script>

<image href={paint.part(art(), 'token')} {...placed('token', x, y)} />
<text {x} y={y + 0.08} class="num" class:hot>{n}</text>
{#each Array(dots) as _, i (i)}
	<circle cx={x + (i - (dots - 1) / 2) * 0.065} cy={y + 0.18} r="0.022" class="pip" class:hot />
{/each}

<style>
	.num {
		fill: var(--eh-token-ink);
		font-size: 0.27px;
		font-weight: 800;
		text-anchor: middle;
		font-variant-numeric: tabular-nums;
	}
	.pip {
		fill: var(--eh-token-ink);
	}
	.hot {
		fill: var(--eh-hot);
	}
</style>
