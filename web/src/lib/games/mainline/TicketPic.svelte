<!-- A ticket's picture: its own piece of the painted map, its two cities joined by a line. -->
<script lang="ts">
	import { useArt } from '#lib/skins/art.js';
	import { LAYOUT, RULES } from './data.js';
	import { MAP_AT, paint } from './paint.js';
	import { cropOf } from './ticket-view.js';

	let { ticket, aspect = 1.6 }: { ticket: number; aspect?: number } = $props();
	const art = useArt('mainline');
	const c = $derived(cropOf(ticket, aspect));
	const a = $derived(LAYOUT.cities[RULES.tickets[ticket].a]);
	const b = $derived(LAYOUT.cities[RULES.tickets[ticket].b]);
	/** One hundredth of the picture's height, so the line is as thick on every ticket. */
	const u = $derived(c.h / 100);
</script>

<svg viewBox="{c.x} {c.y} {c.w} {c.h}" style:aspect-ratio={aspect} aria-hidden="true">
	<image href={paint.map(art())} x={MAP_AT.x} y={MAP_AT.y} width={MAP_AT.w} height={MAP_AT.h} />
	<path d="M{a.x} {a.y}L{b.x} {b.y}" class="case" stroke-width={10 * u} />
	<path d="M{a.x} {a.y}L{b.x} {b.y}" class="line" stroke-width={5 * u} />
	{#each [a, b] as p, i (i)}
		<circle cx={p.x} cy={p.y} r={8 * u} stroke-width={4 * u} />
	{/each}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		background: var(--ml-sea);
	}
	path {
		fill: none;
		stroke-linecap: round;
	}
	.case {
		stroke: var(--ml-paper);
	}
	.line {
		stroke: var(--ml-red);
	}
	circle {
		fill: var(--ml-paper);
		stroke: var(--ml-ink);
	}
</style>
