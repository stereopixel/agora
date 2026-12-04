<!--
	A small drawing for the rules: three hexes meeting at a corner, a settlement on that corner, a
	road along one side, and the three neighbouring corners the distance rule closes (R6.3).
-->
<script lang="ts">
	import { SETTLEMENT } from './art.js';

	const S = Math.sqrt(3);
	/** Pointy-top hexes of radius 1: the three around the settlement's corner. */
	const hexes = [
		{ x: 0, y: 0, fill: 'var(--eh-forest)', token: 8 },
		{ x: S, y: 0, fill: 'var(--eh-hills)', token: 4 },
		{ x: S / 2, y: 1.5, fill: 'var(--eh-fields)', token: 10 }
	];
	const poly = (cx: number, cy: number) =>
		[-90, -30, 30, 90, 150, 210]
			.map((a) => {
				const r = (a * Math.PI) / 180;
				return `${(cx + Math.cos(r)).toFixed(3)},${(cy + Math.sin(r)).toFixed(3)}`;
			})
			.join(' ');
	/** The settlement's corner and its three neighbours (the far ends of its three sides). */
	const settlement = { x: S / 2, y: 0.5 };
	const closed = [
		{ x: S / 2, y: -0.5 },
		{ x: 0, y: 1 },
		{ x: S, y: 1 }
	];
	/** The road runs from the settlement to the corner below-left. */
	const road = closed[1];
</script>

<figure class="corner-figure">
	<svg viewBox="-1.15 -1.2 4.05 3.85" role="img" aria-labelledby="corner-figure-caption">
		{#each hexes as h (h.x + ',' + h.y)}
			<polygon points={poly(h.x, h.y)} fill={h.fill} stroke="var(--eh-shore)" stroke-width="0.05" />
			<circle cx={h.x} cy={h.y} r="0.3" fill="var(--eh-token)" />
			<text
				x={h.x}
				y={h.y + 0.11}
				text-anchor="middle"
				font-size="0.3"
				font-weight="700"
				fill={h.token === 8 ? 'var(--eh-hot)' : 'var(--eh-token-ink)'}
			>
				{h.token}
			</text>
		{/each}
		<line
			x1={settlement.x}
			y1={settlement.y}
			x2={road.x}
			y2={road.y}
			stroke="var(--seat-1)"
			stroke-width="0.16"
			stroke-linecap="round"
		/>
		{#each closed as c (c.x + ',' + c.y)}
			<g transform="translate({c.x} {c.y})" stroke="var(--danger)" stroke-width="0.07">
				<circle r="0.14" fill="var(--surface)" />
				<path d="M-.065-.065l.13.13M.065-.065l-.13.13" stroke-linecap="round" />
			</g>
		{/each}
		<g transform="translate({settlement.x} {settlement.y}) scale(1.1)">
			<path d={SETTLEMENT} fill="var(--seat-1)" stroke="var(--surface)" stroke-width="0.04" />
		</g>
	</svg>
	<figcaption id="corner-figure-caption">
		A settlement sits on a <b>corner</b>, where hexes meet, and takes from all of them: here lumber
		on an 8, brick on a 4 and grain on a 10. A road lies along a <b>side</b>. No settlement or city
		may go on the three corners marked ✕, one step away.
	</figcaption>
</figure>

<style>
	.corner-figure {
		display: flex;
		align-items: center;
		gap: 1em;
		margin-top: 0.75em;
		padding: 0.75em;
		border: 1px solid var(--line);
		border-radius: 0.75rem;
		background: var(--sunken);
	}
	.corner-figure svg {
		width: 11em;
		flex-shrink: 0;
	}
	.corner-figure figcaption {
		font-size: 0.9em;
		color: var(--ink-soft);
	}
	@media (max-width: 30rem) {
		.corner-figure {
			flex-direction: column;
			align-items: stretch;
		}
		.corner-figure svg {
			align-self: center;
		}
	}
</style>
