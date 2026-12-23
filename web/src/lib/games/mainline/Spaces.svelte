<!--
	One route's spaces, inside the map's `<svg>`: paper slots outlined in its colour while it is free,
	the owner's carriages once it is built (`rolling`: they roll on one by one over the slots).
-->
<script lang="ts">
	import { seatVar } from '#lib/design/table/seats.js';
	import { useArt } from '#lib/skins/art.js';
	import { LAYOUT, routePoints, RULES } from './data.js';
	import { paint } from './paint.js';
	import { ROLL_MS } from './story.js';
	import { hue, shapeOf } from './symbols.js';

	interface Props {
		route: number;
		owner: number | null;
		/** Yours: it carries your badge. */
		mine: boolean;
		rolling: boolean;
		/** Say what it scored, in place of your badge. */
		points?: boolean;
		/** Round every space: you can build it, you are building it, or you are looking at it. */
		mark: 'act-mark' | 'chosen' | 'looked' | null;
	}
	let { route, owner, mine, rolling, points = false, mark }: Props = $props();
	const art = useArt('mainline');
	const W = 12.4;
	const r = $derived(RULES.routes[route]);
	const at = $derived(LAYOUT.routes[route]);
	const colour = $derived(r.colour ?? 'grey');
</script>

{#if owner === null || rolling}
	{#each at.spaces as [x, y, turn], k (k)}
		<g transform="translate({x} {y}) rotate({turn})">
			{#if r.tunnel}
				<path
					class="sleepers"
					d="M{-at.size / 2 + 1} -9H{at.size / 2 - 1}M{-at.size / 2 + 1} 9H{at.size / 2 - 1}"
				/>
			{/if}
			<rect
				class="edge"
				x={-at.size / 2 - 0.4}
				y={-W / 2 - 0.4}
				width={at.size + 0.8}
				height={W + 0.8}
				rx="3"
				fill={hue(colour, 'ink')}
			/>
			<rect
				x={-at.size / 2 + 1}
				y={-W / 2 + 1}
				width={at.size - 2}
				height={W - 2}
				rx="2"
				class="slot"
				stroke={hue(colour)}
			/>
			<g transform="rotate({-turn})">
				{#if k < r.ferry}
					<circle r="6.4" class="need" />
					<path d={shapeOf(null)} transform="scale(0.82)" class="loco" />
				{:else if r.colour}
					<path
						d={shapeOf(r.colour)}
						transform="scale(0.86)"
						fill={hue(r.colour)}
						stroke={hue(r.colour, 'ink')}
						stroke-width="1.1"
					/>
				{/if}
			</g>
		</g>
	{/each}
{/if}
{#if owner !== null}
	{#each at.spaces as [x, y, turn], k (k)}
		<g transform="translate({x} {y}) rotate({turn})">
			<g class:rolling style:animation-delay="{200 + k * ROLL_MS}ms">
				<rect
					class="rim"
					x={-at.size / 2 - 1.2}
					y={-W / 2 - 1.9}
					width={at.size + 2.4}
					height={W + 3.8}
					rx="3.6"
				/>
				<image
					href={paint.train(owner, art())}
					x={-at.size / 2}
					y={-W / 2 - 0.7}
					width={at.size}
					height={W + 1.4}
					preserveAspectRatio="none"
				/>
			</g>
		</g>
	{/each}
	{@const [x, y] = at.spaces[at.spaces.length >> 1]}
	{#if points}
		<g transform="translate({x} {y})" class="scored">
			<rect x="-17" y="-12" width="34" height="24" rx="7" stroke={seatVar(owner)} />
			<text text-anchor="middle" y="6">+{routePoints(route)}</text>
		</g>
	{:else if mine && !rolling}
		<g transform="translate({x} {y})">
			<circle r="7.6" class="badge" />
			<path d={shapeOf('white')} transform="scale(0.95)" fill={seatVar(owner)} />
		</g>
	{/if}
{/if}
{#if mark}
	{#each at.spaces as [x, y, turn], k (k)}
		<rect
			class={mark}
			x={-at.size / 2 - 2.6}
			y={-W / 2 - 2.6}
			width={at.size + 5.2}
			height={W + 5.2}
			rx="5"
			transform="translate({x} {y}) rotate({turn})"
		/>
	{/each}
{/if}

<style>
	.slot {
		fill: var(--ml-paper);
		stroke-width: 2.6;
	}
	.sleepers {
		stroke: var(--ml-tunnel);
		stroke-width: 4;
		stroke-dasharray: 3.4 3;
	}
	.need {
		fill: var(--ml-ink);
	}
	.loco {
		fill: var(--ml-gold);
	}
	.rim {
		fill: var(--ml-ink);
	}
	.act-mark,
	.chosen {
		--act-w: 2.4;
	}
	.chosen {
		fill: color-mix(in srgb, var(--accent) 22%, transparent);
		stroke: var(--accent);
		stroke-width: 3;
	}
	.looked {
		fill: none;
		stroke: var(--ml-ink);
		stroke-width: 2;
	}
	.rolling {
		animation: roll 420ms cubic-bezier(0.2, 0.8, 0.3, 1.15) backwards;
	}
	@keyframes roll {
		from {
			opacity: 0;
			transform: translateX(-34px) scale(1.25);
		}
	}
	.scored rect {
		fill: var(--ml-paper);
		stroke-width: 3.5;
	}
	.scored text {
		fill: var(--ml-ink);
		stroke: none;
		font: 800 16px var(--font-brand);
	}
	.badge {
		fill: var(--ml-paper);
		stroke: var(--ml-ink);
		stroke-width: 1.8;
	}
	@media (prefers-reduced-motion: reduce) {
		.rolling {
			animation: none;
		}
	}
</style>
