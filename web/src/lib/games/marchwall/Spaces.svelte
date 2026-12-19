<!--
	Where the drawn tile may go, and your draft laid on one of those spaces. A space with a small
	flag closes something in at least one turn of the tile.
-->
<script lang="ts">
	import TileArt from './TileArt.svelte';

	interface Props {
		spaces: { x: number; y: number; closes: boolean }[];
		draft: { x: number; y: number; rot: number } | null;
		drawn: number | null;
		/** What the draft pays you at once. */
		gain: number;
		/** Enlarges the number when the board is small. */
		grow: number;
		onpick: (x: number, y: number) => void;
	}
	let { spaces, draft, drawn, gain, grow, onpick }: Props = $props();
</script>

{#each spaces as s (`${s.x},${s.y}`)}
	<g
		role="button"
		tabindex="0"
		data-tut="space:{s.x},{s.y}"
		aria-label="Place the tile at {s.x}, {-s.y}{s.closes ? ', closes a feature' : ''}"
		class="cell"
		onclick={(e) => e.detail === 0 && onpick(s.x, s.y)}
		onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onpick(s.x, s.y)}
	>
		<rect x={s.x * 100 + 6} y={s.y * 100 + 6} width="88" height="88" rx="10" class="space" />
		{#if s.closes}
			<path
				d="M{s.x * 100 + 18} {s.y * 100 + 34}v-18h16l-5 5 5 5h-13"
				class="flag"
				pointer-events="none"
			/>
		{/if}
	</g>
{/each}

{#if draft && drawn !== null}
	<g transform="translate({draft.x * 100} {draft.y * 100})" pointer-events="none">
		<rect x="2" y="6" width="100" height="100" class="lift" />
		<g transform="translate(0 -3)">
			<TileArt layout={drawn} rot={draft.rot} />
			<rect x="1.5" y="1.5" width="97" height="97" class="frame" />
		</g>
		{#if gain > 0}
			<text x="50" y="-12" font-size={30 * grow}>+{gain}</text>
		{/if}
	</g>
{/if}

<style>
	.cell {
		cursor: pointer;
		outline: none;
	}
	.cell:focus-visible .space {
		stroke: var(--accent);
		stroke-width: 6;
	}
	.space {
		fill: var(--mw-legal);
		fill-opacity: 0.2;
		stroke: var(--mw-legal);
		stroke-width: 3;
		stroke-dasharray: 10 8;
	}
	.cell:hover .space,
	.cell:focus-visible .space {
		fill-opacity: 0.4;
	}
	.flag {
		fill: var(--mw-legal);
		stroke: var(--mw-priory-ink);
		stroke-width: 1.5;
		stroke-linejoin: round;
	}
	.lift {
		fill: var(--mw-edge);
		opacity: 0.55;
	}
	.frame {
		fill: none;
		stroke: var(--mw-legal);
		stroke-width: 3.5;
	}
	text {
		font-weight: 800;
		text-anchor: middle;
		fill: var(--mw-legal);
		paint-order: stroke;
		stroke: var(--mw-priory-ink);
		stroke-width: 6px;
		stroke-linejoin: round;
	}
</style>
