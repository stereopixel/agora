<!--
	The home page's picture: a board that belongs to no game, with pawns, dice and a few wooden
	counters. The middle repeats the Agora mark. Colours are `--hero-*` and the seat colours.
-->
<script lang="ts">
	import {
		cellCentre,
		DEPTH,
		iso,
		patch,
		PAWNS,
		points,
		SIZE,
		tileKind,
		tileSeat,
		TRACK,
		VIEW,
		type Point
	} from './board.js';
	import Die from './Die.svelte';
	import Pawn from './Pawn.svelte';

	let { class: klass = '' }: { class?: string } = $props();

	const left = iso(0, SIZE);
	const front = iso(SIZE, SIZE);
	const right = iso(SIZE, 0);
	const down = ([x, y]: Point): Point => [x, y + DEPTH];
	const middle = SIZE / 2;

	/** The mark's four seats round its square. */
	const pegs = [
		iso(middle - 1.55, middle - 1.55),
		iso(middle + 1.55, middle - 1.55),
		iso(middle - 1.55, middle + 1.55),
		iso(middle + 1.55, middle + 1.55)
	];
	/** Counters stacked in the plaza: where, and how many. */
	const stacks = [
		{ at: iso(1.8, 3.6), n: 3, tone: '--hero-token' },
		{ at: iso(2.4, 4.5), n: 2, tone: '--hero-token-2' },
		{ at: iso(4.3, 1.6), n: 1, tone: '--hero-token' }
	];
	const star = 'M0 -11 L3.2 -3.6 11 -3.4 4.8 1.6 7 9.4 0 5 -7 9.4 -4.8 1.6 -11 -3.4 -3.2 -3.6 Z';
</script>

<svg
	viewBox="{VIEW.x} {VIEW.y} {VIEW.width} {VIEW.height}"
	class="block w-full {klass}"
	aria-hidden="true"
>
	<defs>
		<radialGradient id="hero-floor">
			<stop offset="0.55" stop-color="var(--hero-shadow)" />
			<stop offset="1" stop-color="var(--hero-shadow)" stop-opacity="0" />
		</radialGradient>
	</defs>
	<ellipse cx="0" cy="260" rx="378" ry="140" fill="url(#hero-floor)" />

	<!-- the slab -->
	<g stroke-linejoin="round" stroke-width="10">
		<polygon
			points={points([left, front, down(front), down(left)])}
			fill="var(--hero-slab)"
			stroke="var(--hero-slab)"
		/>
		<polygon
			points={points([front, right, down(right), down(front)])}
			fill="var(--hero-slab-2)"
			stroke="var(--hero-slab-2)"
		/>
		<polygon points={patch(0, 0, SIZE, SIZE)} fill="var(--hero-board)" stroke="var(--hero-board)" />
	</g>

	<!-- the track -->
	{#each TRACK as cell, i (i)}
		{@const kind = tileKind(i)}
		{@const [x, y] = cellCentre(cell)}
		<polygon
			points={patch(cell[0], cell[1], 1, 1, 0.06)}
			fill={kind === 'seat'
				? `var(--seat-${tileSeat(i)})`
				: kind === 'start'
					? 'var(--accent)'
					: kind === 'corner'
						? 'var(--hero-corner)'
						: kind === 'alt'
							? 'var(--hero-tile-2)'
							: 'var(--hero-tile)'}
			stroke="var(--hero-line)"
			stroke-linejoin="round"
		/>
		{#if kind === 'star' || kind === 'corner'}
			<path
				d={star}
				transform="translate({x} {y}) scale(1.2 0.6)"
				fill={kind === 'star' ? 'var(--accent)' : 'var(--hero-tile)'}
			/>
		{:else if kind === 'start'}
			<path
				d="M-12 -7 L12 0 L-12 7 Z"
				transform="translate({x} {y}) rotate(-26)"
				fill="var(--accent-ink)"
			/>
		{/if}
	{/each}

	<!-- the plaza: paths in from the corners to the mark -->
	<polygon
		points={patch(1, 1, SIZE - 2, SIZE - 2, 0.12)}
		fill="var(--hero-plaza)"
		stroke="var(--hero-line)"
		stroke-linejoin="round"
	/>
	<polygon
		points={patch(1, 1, SIZE - 2, SIZE - 2, 0.45)}
		fill="none"
		stroke="var(--hero-line)"
		stroke-width="2"
		stroke-dasharray="2 9"
		stroke-linecap="round"
	/>
	<polygon points={patch(middle - 1, middle - 1, 2, 2)} fill="var(--hero-shadow)" />
	<g transform="translate(0 -9)">
		<polygon
			points={patch(middle - 1, middle - 1, 2, 2, 0.08)}
			fill="var(--accent)"
			stroke="var(--accent)"
			stroke-width="8"
			stroke-linejoin="round"
		/>
	</g>
	{#each pegs as [x, y], i (i)}
		<ellipse cx={x} cy={y} rx="19" ry="9.5" fill="var(--hero-slab-2)" />
		<ellipse cx={x} cy={y - 7} rx="19" ry="9.5" fill="var(--hero-peg)" />
	{/each}

	{#each stacks as s, i (i)}
		{#each { length: s.n } as _, k (k)}
			{@const [x, y] = s.at}
			<g transform="translate({x} {y - k * 8})">
				<path d="M-17 -7 V0 A17 8.5 0 0 0 17 0 V-7 Z" fill="var({s.tone})" />
				<path d="M-17 -7 V0 A17 8.5 0 0 0 17 0 V-7 Z" fill="black" opacity="0.22" />
				<ellipse cy="-7" rx="17" ry="8.5" fill="var({s.tone})" />
			</g>
		{/each}
	{/each}

	<Die x={iso(4.9, 3.7)[0]} y={iso(4.9, 3.7)[1]} faces={[5, 3, 1]} class="die" />
	<Die x={iso(4.1, 5.1)[0]} y={iso(4.1, 5.1)[1]} faces={[2, 6, 4]} size={26} class="die late" />

	{#each PAWNS as p (p.seat)}
		{@const [x, y] = cellCentre(TRACK[p.cell])}
		<Pawn {x} {y} seat={p.seat} class={p.hops ? 'hop' : ''} />
	{/each}
</svg>

<style>
	/* Both end where they started, so reduced motion (one instant run) leaves them at rest. */
	svg :global(.hop) {
		animation: hop 5s 1.2s infinite;
	}
	svg :global(.die) {
		animation: drop 0.7s var(--ease-out) backwards;
	}
	svg :global(.late) {
		animation-delay: 0.15s;
	}
	@keyframes hop {
		0%,
		16%,
		100% {
			translate: 0 0;
		}
		8% {
			translate: 0 -26px;
		}
	}
	@keyframes drop {
		from {
			translate: 0 -46px;
			opacity: 0;
		}
	}
</style>
