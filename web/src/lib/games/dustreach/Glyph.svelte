<!--
	The small pictures of Dustreach: goods, farm animals and crops, the Sleepers' kinds and the
	Port. One set drawn in a 20×20 box, used by the board, the mat and the player aid, so a thing
	looks the same everywhere. `tone` colours it (`good` goods use their own tokens). The name is
	`aria-hidden`: callers label the thing that holds it.
-->
<script lang="ts">
	export type GlyphName =
		| 'coal'
		| 'iron'
		| 'gold'
		| 'phosphate'
		| 'corn'
		| 'cattle'
		| 'sheep'
		| 'cthulhu'
		| 'gloomtide'
		| 'wingborn'
		| 'risen'
		| 'wardens'
		| 'temple'
		| 'empty'
		| 'unknown'
		| 'port'
		| 'cube'
		| 'unit'
		| 'card';
	interface Props {
		name: GlyphName;
		size?: number | string;
		/** Stroke and fill for the glyphs that take the surrounding colour. */
		color?: string;
	}
	let { name, size = '100%', color = 'currentColor' }: Props = $props();
</script>

<svg
	viewBox="-10 -10 20 20"
	width={size}
	height={size}
	aria-hidden="true"
	stroke-linejoin="round"
	stroke-linecap="round"
>
	{#if name === 'coal'}
		<path
			d="M-7 2L-5-5 1-7.5 7-3.5 6 4 0 7.5-6.5 5Z"
			fill="var(--dr-coal)"
			stroke="black"
			stroke-opacity="0.5"
			stroke-width="1"
		/>
		<path
			d="M-4-3 0-5 3-2M-2 3 2 1"
			stroke="white"
			stroke-opacity="0.35"
			fill="none"
			stroke-width="1.2"
		/>
	{:else if name === 'iron'}
		<path
			d="M-8 5-5.5-4h11L8 5Z"
			fill="var(--dr-iron)"
			stroke="black"
			stroke-opacity="0.5"
			stroke-width="1"
		/>
		<path
			d="M-5.5-4-3-7h8.5L5.5-4"
			fill="white"
			fill-opacity="0.45"
			stroke="black"
			stroke-opacity="0.4"
			stroke-width="1"
		/>
	{:else if name === 'gold'}
		<circle r="7.5" fill="var(--dr-gold)" stroke="black" stroke-opacity="0.45" stroke-width="1" />
		<circle r="4.6" fill="none" stroke="black" stroke-opacity="0.35" stroke-width="1.2" />
		<path d="M-1.6 0h3.2M0-2v4" stroke="black" stroke-opacity="0.45" stroke-width="1.2" />
	{:else if name === 'phosphate'}
		<path
			d="M0-8 6.5-1 0 8-6.5-1Z"
			fill="var(--dr-phosphate)"
			stroke="black"
			stroke-opacity="0.45"
			stroke-width="1"
		/>
		<path
			d="M-6.5-1H6.5M0-8l-2.4 7L0 8l2.4-9Z"
			fill="none"
			stroke="black"
			stroke-opacity="0.3"
			stroke-width="0.9"
		/>
	{:else if name === 'corn'}
		<ellipse
			cx="0"
			cy="-1.5"
			rx="3.2"
			ry="6.2"
			fill="#f0c94a"
			stroke="black"
			stroke-opacity="0.4"
			stroke-width="1"
		/>
		<path
			d="M-3 7.5Q-4-1-1.2 1.5M3 7.5Q4-1 1.2 1.5"
			fill="none"
			stroke="#4d7a2e"
			stroke-width="1.8"
		/>
		<path d="M-1.5-5 1.5-1M1.5-5-1.5-1" stroke="black" stroke-opacity="0.35" stroke-width="0.9" />
	{:else if name === 'cattle'}
		<path d="M-8-5Q-8 0-4-1M8-5Q8 0 4-1" fill="none" stroke="#efe6cf" stroke-width="2" />
		<path
			d="M-5-2h10L4 6Q0 9-4 6Z"
			fill="#8a5a3c"
			stroke="black"
			stroke-opacity="0.45"
			stroke-width="1"
		/>
		<circle cx="-2" cy="1.5" r="0.9" fill="black" />
		<circle cx="2" cy="1.5" r="0.9" fill="black" />
	{:else if name === 'sheep'}
		<g fill="#f4efe2" stroke="black" stroke-opacity="0.4" stroke-width="1">
			<circle cx="-3.5" cy="-1" r="3.6" />
			<circle cx="1" cy="-3" r="3.6" />
			<circle cx="4" cy="0.5" r="3.4" />
			<circle cx="0" cy="1.5" r="3.8" />
		</g>
		<ellipse cx="-4.8" cy="3.6" rx="2.6" ry="2.2" fill="#3c3430" />
	{:else if name === 'cthulhu'}
		<circle cy="-2" r="5.2" fill={color} />
		<path
			d="M-4 2Q-6 6-3 8M-1.4 3Q-2 7 0 8.4M1.4 3Q2 7 0 8.4M4 2Q6 6 3 8"
			fill="none"
			stroke={color}
			stroke-width="1.6"
		/>
		<circle cx="-2" cy="-2.5" r="1" fill="var(--dr-sleeper)" />
		<circle cx="2" cy="-2.5" r="1" fill="var(--dr-sleeper)" />
	{:else if name === 'gloomtide'}
		<path d="M-8 3Q-5-5-2 1T4-1T8 3Q8 7 0 7T-8 3Z" fill={color} />
		<circle cx="-2" cy="1" r="1" fill="var(--dr-sleeper)" />
		<circle cx="2.5" cy="0.6" r="1" fill="var(--dr-sleeper)" />
	{:else if name === 'wingborn'}
		<path d="M0 6-8-5Q-3-6 0-1Q3-6 8-5Z" fill={color} />
		<circle cy="-1.5" r="1.2" fill="var(--dr-sleeper)" />
	{:else if name === 'risen'}
		<path d="M-5.5 2a5.5 6 0 1 1 11 0v4h-11Z" fill={color} />
		<circle cx="-2" cy="0" r="1.5" fill="var(--dr-sleeper)" />
		<circle cx="2" cy="0" r="1.5" fill="var(--dr-sleeper)" />
		<path d="M-2.6 6V3.6M0 6V3.6M2.6 6V3.6" stroke="var(--dr-sleeper)" stroke-width="1" />
	{:else if name === 'wardens'}
		<path d="M0-8 7-5v5Q7 5 0 8-7 5-7 0v-5Z" fill={color} />
		<path d="M0-4.5v9M-3.5-0.5h7" stroke="var(--dr-sleeper)" stroke-width="1.6" />
	{:else if name === 'temple'}
		<path
			d="M-7 6H7M-5.5 6V-2M0 6V-2M5.5 6V-2M-8-2 0-8 8-2Z"
			fill={color}
			stroke={color}
			stroke-width="1.8"
		/>
	{:else if name === 'empty'}
		<circle r="5" fill="none" stroke={color} stroke-width="1.6" stroke-dasharray="2 2.4" />
	{:else if name === 'unknown'}
		<path
			d="M-3-3.6Q-3-6.4 0-6.4T3-3.6Q3-1.6 0 0V2"
			fill="none"
			stroke={color}
			stroke-width="2.2"
		/>
		<circle cy="5.8" r="1.4" fill={color} />
	{:else if name === 'port'}
		<circle cy="-6" r="2" fill="none" stroke={color} stroke-width="1.7" />
		<path
			d="M0-4V7M-4.4 1.8Q-4 7 0 7T4.4 1.8M-3-0.4H3"
			fill="none"
			stroke={color}
			stroke-width="1.7"
		/>
	{:else if name === 'cube'}
		<path d="M0-7 6-3.6v7L0 7-6 3.6v-7Z" fill={color} fill-opacity="0.9" />
		<path
			d="M-6-3.6 0 0l6-3.6M0 0v7"
			fill="none"
			stroke="black"
			stroke-opacity="0.35"
			stroke-width="1"
		/>
	{:else if name === 'unit'}
		<path d="M0-8 7-5v5Q7 5 0 8-7 5-7 0v-5Z" fill="none" stroke={color} stroke-width="1.8" />
		<path d="M-3 1 0-3 3 1" fill="none" stroke={color} stroke-width="1.8" />
	{:else}
		<rect
			x="-6"
			y="-8"
			width="12"
			height="16"
			rx="2"
			fill="none"
			stroke={color}
			stroke-width="1.8"
		/>
		<path d="M-3-3h6M-3 0h6M-3 3h3.5" stroke={color} stroke-width="1.4" />
	{/if}
</svg>
