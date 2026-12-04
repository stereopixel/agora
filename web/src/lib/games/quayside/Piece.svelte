<!--
	One thing standing on the town's open ground, drawn flat from above with a short drop shadow and
	a darker front edge (2.5D), in the board's printed style. The unit is a lot: a tree's canopy is
	about half a lot across, a stall a little over half, a fountain just over one. (0, 0) is where
	it stands. Colours are the board's tokens (`--qs-*`), so skins and dark mode apply. Decoration
	only: inside the board's SVG, never a target.
-->
<script lang="ts" module>
	export type Kind =
		| 'tree'
		| 'pine'
		| 'bush'
		| 'flowers'
		| 'stall'
		| 'well'
		| 'crates'
		| 'barrels'
		| 'cart'
		| 'fountain'
		| 'bench'
		| 'lamp'
		| 'boat';
</script>

<script lang="ts">
	interface Props {
		kind: Kind;
		x: number;
		y: number;
		/** On top of its real size. */
		scale?: number;
		/** Degrees about where it stands. */
		rotate?: number;
		/** Mirrored left to right (the boat). */
		flip?: boolean;
	}
	let { kind, x, y, scale = 1, rotate = 0, flip = false }: Props = $props();
	const SHADE = 'rgb(0 0 0 / 0.16)';
	const EDGE = 'rgb(0 0 0 / 0.28)';
</script>

<g
	transform="translate({x} {y}) rotate({rotate}) scale({flip ? -scale : scale} {scale})"
	aria-hidden="true"
	pointer-events="none"
	stroke-linejoin="round"
	stroke-linecap="round"
>
	{#if kind === 'tree'}
		<ellipse cx="0.06" cy="0.14" rx="0.3" ry="0.15" fill={SHADE} />
		<rect x="-0.035" y="0.08" width="0.07" height="0.15" fill="var(--qs-wood-2)" />
		<circle cx="0" cy="-0.04" r="0.3" fill="var(--qs-garden-2)" stroke={EDGE} stroke-width="0.02" />
		<circle cx="-0.1" cy="-0.12" r="0.15" fill="var(--qs-garden)" opacity="0.7" />
		<circle cx="0.11" cy="0.04" r="0.13" fill="var(--qs-leaf-d)" opacity="0.5" />
	{:else if kind === 'pine'}
		<ellipse cx="0.05" cy="0.15" rx="0.2" ry="0.1" fill={SHADE} />
		<rect x="-0.03" y="0.1" width="0.06" height="0.1" fill="var(--qs-wood-2)" />
		<path
			d="M0 -0.4 L0.23 0.02 L-0.23 0.02Z"
			fill="var(--qs-leaf-d)"
			stroke={EDGE}
			stroke-width="0.02"
		/>
		<path
			d="M0 -0.22 L0.27 0.14 L-0.27 0.14Z"
			fill="var(--qs-garden-2)"
			stroke={EDGE}
			stroke-width="0.02"
		/>
		<path d="M0 -0.4 L0.08 -0.2 L-0.05 -0.1Z" fill="var(--qs-garden)" opacity="0.6" />
	{:else if kind === 'bush'}
		<ellipse cx="0.04" cy="0.1" rx="0.22" ry="0.09" fill={SHADE} />
		<circle
			cx="-0.08"
			cy="0.01"
			r="0.12"
			fill="var(--qs-garden-2)"
			stroke={EDGE}
			stroke-width="0.018"
		/>
		<circle
			cx="0.09"
			cy="0.02"
			r="0.11"
			fill="var(--qs-leaf-d)"
			stroke={EDGE}
			stroke-width="0.018"
		/>
		<circle
			cx="0"
			cy="-0.07"
			r="0.12"
			fill="var(--qs-garden-2)"
			stroke={EDGE}
			stroke-width="0.018"
		/>
		<circle cx="-0.04" cy="-0.1" r="0.05" fill="var(--qs-garden)" opacity="0.7" />
		<circle cx="0.06" cy="-0.02" r="0.022" fill="var(--trade-9)" />
		<circle cx="-0.09" cy="0.05" r="0.022" fill="var(--trade-9)" />
	{:else if kind === 'flowers'}
		<rect x="-0.27" y="-0.12" width="0.58" height="0.3" rx="0.04" fill={SHADE} />
		<rect x="-0.3" y="-0.16" width="0.6" height="0.3" rx="0.04" fill="var(--qs-wood-2)" />
		<rect x="-0.26" y="-0.12" width="0.52" height="0.22" rx="0.025" fill="var(--qs-garden-2)" />
		{#each [[-0.19, -0.06, 9], [-0.06, -0.02, 6], [0.07, -0.07, 10], [0.19, -0.02, 9], [-0.14, 0.05, 6], [0.0, 0.06, 10], [0.14, 0.05, 6]] as [fx, fy, t] (`${fx},${fy}`)}
			<circle cx={fx} cy={fy} r="0.04" fill="var(--trade-{t})" />
			<circle cx={fx} cy={fy} r="0.014" fill="var(--qs-cream)" />
		{/each}
	{:else if kind === 'stall'}
		<rect x="-0.28" y="-0.12" width="0.62" height="0.4" rx="0.03" fill={SHADE} />
		<!-- the counter's front, under the awning -->
		<rect x="-0.29" y="0.08" width="0.58" height="0.12" fill="var(--qs-wood-2)" />
		<circle cx="-0.18" cy="0.13" r="0.028" fill="var(--trade-9)" />
		<circle cx="-0.08" cy="0.13" r="0.028" fill="var(--trade-6)" />
		<circle cx="0.02" cy="0.13" r="0.028" fill="var(--qs-garden-2)" />
		<circle cx="0.12" cy="0.13" r="0.028" fill="var(--trade-6)" />
		<circle cx="0.22" cy="0.13" r="0.028" fill="var(--trade-9)" />
		<!-- the striped awning, seen from above -->
		<rect
			x="-0.31"
			y="-0.2"
			width="0.62"
			height="0.3"
			fill="var(--qs-cream)"
			stroke={EDGE}
			stroke-width="0.02"
		/>
		{#each [0, 1, 2, 3, 4] as i (i)}
			<rect x={-0.31 + i * 0.1244} y="-0.2" width="0.062" height="0.3" fill="var(--qs-awn)" />
		{/each}
		<rect x="-0.31" y="0.07" width="0.62" height="0.04" fill={EDGE} />
	{:else if kind === 'well'}
		<ellipse cx="0.05" cy="0.12" rx="0.27" ry="0.13" fill={SHADE} />
		<circle cx="0" cy="0.02" r="0.22" fill="var(--qs-stone-2)" />
		<circle cx="0" cy="-0.01" r="0.22" fill="var(--qs-stone)" stroke={EDGE} stroke-width="0.02" />
		<circle cx="0" cy="-0.01" r="0.13" fill="var(--qs-water)" />
		<circle cx="0" cy="-0.01" r="0.13" fill="none" stroke="var(--qs-stone-2)" stroke-width="0.02" />
		<!-- a little tiled roof on two posts -->
		<rect
			x="-0.27"
			y="-0.2"
			width="0.54"
			height="0.17"
			fill="var(--qs-awn)"
			stroke={EDGE}
			stroke-width="0.02"
		/>
		<rect x="-0.27" y="-0.2" width="0.54" height="0.07" fill="var(--qs-cream)" opacity="0.25" />
		<rect x="-0.27" y="-0.04" width="0.54" height="0.025" fill={EDGE} />
	{:else if kind === 'crates'}
		<rect x="-0.2" y="-0.03" width="0.5" height="0.3" rx="0.03" fill={SHADE} />
		<rect x="-0.24" y="-0.02" width="0.28" height="0.26" fill="var(--qs-wood-2)" />
		<rect
			x="-0.24"
			y="-0.08"
			width="0.28"
			height="0.24"
			fill="var(--qs-wood)"
			stroke={EDGE}
			stroke-width="0.018"
		/>
		<path
			d="M-0.24 0.0H0.04M-0.24 0.08H0.04M-0.1 -0.08V0.16"
			stroke={EDGE}
			stroke-width="0.016"
			fill="none"
		/>
		<rect x="0.03" y="0.04" width="0.22" height="0.2" fill="var(--qs-wood-2)" />
		<rect
			x="0.03"
			y="-0.01"
			width="0.22"
			height="0.2"
			fill="var(--qs-wood)"
			stroke={EDGE}
			stroke-width="0.018"
		/>
		<path d="M0.03 0.07H0.25M0.14 -0.01V0.19" stroke={EDGE} stroke-width="0.016" fill="none" />
		<rect
			x="-0.14"
			y="-0.16"
			width="0.17"
			height="0.15"
			fill="var(--qs-wood)"
			stroke={EDGE}
			stroke-width="0.018"
		/>
	{:else if kind === 'barrels'}
		<ellipse cx="0.04" cy="0.12" rx="0.3" ry="0.12" fill={SHADE} />
		{#each [[-0.13, 0.04], [0.13, 0.05], [0, -0.1]] as [bx, by] (`${bx},${by}`)}
			<circle cx={bx} cy={by + 0.04} r="0.115" fill="var(--qs-wood-2)" />
			<circle cx={bx} cy={by} r="0.115" fill="var(--qs-wood)" stroke={EDGE} stroke-width="0.018" />
			<circle cx={bx} cy={by} r="0.075" fill="none" stroke="var(--qs-wood-2)" stroke-width="0.02" />
		{/each}
	{:else if kind === 'cart'}
		<rect x="-0.27" y="-0.1" width="0.62" height="0.34" rx="0.03" fill={SHADE} />
		<!-- two wheels, a bed and sacks, with handles to the right -->
		<rect x="-0.1" y="-0.2" width="0.2" height="0.07" rx="0.025" fill="var(--qs-wood-2)" />
		<rect x="-0.1" y="0.13" width="0.2" height="0.07" rx="0.025" fill="var(--qs-wood-2)" />
		<path
			d="M0.25 -0.07L0.55 -0.05M0.25 0.09L0.55 0.07"
			stroke="var(--qs-wood-2)"
			stroke-width="0.035"
			fill="none"
		/>
		<rect
			x="-0.27"
			y="-0.13"
			width="0.54"
			height="0.3"
			rx="0.025"
			fill="var(--qs-wood)"
			stroke={EDGE}
			stroke-width="0.02"
		/>
		<circle cx="-0.1" cy="0" r="0.09" fill="var(--qs-cream)" stroke={EDGE} stroke-width="0.016" />
		<circle
			cx="0.06"
			cy="0.05"
			r="0.085"
			fill="var(--qs-cream)"
			stroke={EDGE}
			stroke-width="0.016"
		/>
		<circle
			cx="0.05"
			cy="-0.06"
			r="0.07"
			fill="var(--qs-cream)"
			stroke={EDGE}
			stroke-width="0.016"
		/>
	{:else if kind === 'fountain'}
		<ellipse cx="0.07" cy="0.12" rx="0.6" ry="0.5" fill={SHADE} />
		<circle cx="0" cy="0.03" r="0.55" fill="var(--qs-stone-2)" />
		<circle cx="0" cy="0" r="0.55" fill="var(--qs-stone)" stroke={EDGE} stroke-width="0.02" />
		<circle cx="0" cy="0" r="0.44" fill="var(--qs-water-2)" />
		<circle
			cx="0"
			cy="0"
			r="0.3"
			fill="none"
			stroke="var(--qs-splash)"
			stroke-width="0.018"
			opacity="0.7"
			stroke-dasharray="0.08 0.07"
		/>
		<circle cx="0" cy="0.02" r="0.19" fill="var(--qs-stone-2)" />
		<circle cx="0" cy="0" r="0.19" fill="var(--qs-stone)" stroke={EDGE} stroke-width="0.018" />
		<circle cx="0" cy="0" r="0.13" fill="var(--qs-splash)" />
		<circle cx="0" cy="0" r="0.045" fill="var(--qs-water-2)" />
	{:else if kind === 'bench'}
		<rect x="-0.2" y="-0.04" width="0.44" height="0.16" rx="0.02" fill={SHADE} />
		<rect x="-0.22" y="0.04" width="0.44" height="0.05" fill="var(--qs-wood-2)" />
		<rect
			x="-0.22"
			y="-0.07"
			width="0.44"
			height="0.13"
			rx="0.015"
			fill="var(--qs-wood)"
			stroke={EDGE}
			stroke-width="0.016"
		/>
		<path d="M-0.22 -0.03H0.22M-0.22 0.01H0.22" stroke={EDGE} stroke-width="0.012" fill="none" />
		<rect x="-0.22" y="-0.1" width="0.44" height="0.04" fill="var(--qs-wood-2)" />
	{:else if kind === 'lamp'}
		<ellipse cx="0.05" cy="0.08" rx="0.1" ry="0.04" fill={SHADE} />
		<circle cx="0" cy="-0.02" r="0.17" fill="var(--qs-cream)" opacity="0.4" />
		<rect x="-0.022" y="-0.02" width="0.044" height="0.1" fill="var(--qs-ink-soft)" />
		<circle cx="0" cy="-0.02" r="0.07" fill="var(--qs-ink-soft)" />
		<circle cx="0" cy="-0.03" r="0.045" fill="var(--qs-cream)" />
	{:else if kind === 'boat'}
		<!-- a sailing boat seen from the side, on its own ripples -->
		<ellipse cx="0.02" cy="0.15" rx="0.5" ry="0.07" fill="rgb(0 0 0 / 0.18)" />
		<path
			d="M-0.58 0.15q0.08 -0.03 0.16 0M-0.52 0.2q0.1 -0.03 0.2 0"
			stroke="var(--qs-splash)"
			stroke-width="0.025"
			fill="none"
			opacity="0.8"
		/>
		<path
			d="M-0.42 -0.02 H0.44 Q0.37 0.12 0.2 0.13 H-0.26 Q-0.37 0.1 -0.42 -0.02Z"
			fill="var(--qs-wood-2)"
			stroke={EDGE}
			stroke-width="0.02"
		/>
		<path d="M-0.42 -0.02 H0.44 L0.42 0.02 H-0.4Z" fill="var(--qs-cream)" />
		<rect
			x="-0.3"
			y="-0.1"
			width="0.2"
			height="0.09"
			rx="0.015"
			fill="var(--qs-cream)"
			stroke={EDGE}
			stroke-width="0.016"
		/>
		<path d="M0.05 -0.03V-0.7" stroke="var(--qs-wood-2)" stroke-width="0.03" fill="none" />
		<path
			d="M0.07 -0.08V-0.64Q0.3 -0.38 0.36 -0.08Z"
			fill="var(--qs-cream)"
			stroke={EDGE}
			stroke-width="0.02"
		/>
		<path
			d="M0.02 -0.08V-0.5Q-0.18 -0.3 -0.28 -0.08Z"
			fill="var(--qs-stone)"
			stroke={EDGE}
			stroke-width="0.02"
		/>
		<path d="M0.05 -0.7l0.14 0.04l-0.14 0.04Z" fill="var(--qs-awn)" />
	{/if}
</g>
