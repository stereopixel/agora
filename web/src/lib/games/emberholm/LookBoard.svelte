<!--
	Emberholm's look board (`/design?s=art-emberholm`): every render from `art/emberholm`, the
	player pieces in each seat's colour, beside the board's own SVG glyphs, to sign the style off
	before the full set is made. Shown on the table surface in both themes.
-->
<script lang="ts">
	import { prefs } from '#lib/prefs.svelte.js';
	import { SHAPES } from '#lib/design/SeatMark.svelte';
	import Sprite from '../Sprite.svelte';
	import Knight from './ashfleet/Knight.svelte';
	import { CITY, SETTLEMENT } from './art.js';
	import { ART } from './renders.svelte.js';

	const SEATS = [0, 1, 2, 3, 4, 5];
	const settlement = $derived(ART.get('settlement'));
	const city = $derived(ART.get('city'));
	const road = $derived(ART.get('road'));
	/** The one rendered hex; the other terrains are SVG in `Board.svelte`. */
	const HEXES = [
		['forest', 'Forest'],
		['hills', 'Hills'],
		['pasture', 'Pasture'],
		['fields', 'Fields'],
		['mountain', 'Mountain'],
		['desert', 'Desert'],
		['mist', 'Mist (Tidewild)'],
		['vein', 'Vein (Tidewild)']
	] as const;
	const robber = $derived(ART.get('robber'));
	const RANKS = [1, 2, 3] as const;
	const card = $derived(ART.get('card-forest'));
	const die = $derived(ART.get('die-5'));
</script>

<div class="table-surface min-h-dvh p-4 text-on-table sm:p-8">
	<div class="mx-auto flex max-w-3xl flex-col gap-8">
		<header>
			<h1 class="text-xl font-semibold">Emberholm look board</h1>
			<p class="text-sm opacity-80">
				Rendered in Blender (<code>art/emberholm</code>), tinted per seat in the browser. Left of
				each row: the board's SVG glyph they replace.
			</p>
		</header>

		<section class="flex flex-col gap-2">
			<h2 class="text-sm font-semibold">Pieces in every seat colour</h2>
			<svg
				viewBox="-0.6 -0.6 8.2 3.4"
				class="w-full"
				role="img"
				aria-label="Settlements, cities and roads in each seat colour"
			>
				{#each SEATS as s (s)}
					{@const x = 1.4 + s * 1.1}
					<!-- the SVG glyphs, in the first column -->
					{#if s === 0}
						<g transform="translate(0 0)">
							<path
								d={SETTLEMENT}
								transform="scale(1.25)"
								fill="var(--seat-0)"
								stroke="var(--eh-token)"
								stroke-width="0.045"
							/>
						</g>
						<g transform="translate(0 1.1)">
							<path
								d={CITY}
								transform="scale(1.15)"
								fill="var(--seat-0)"
								stroke="var(--eh-token)"
								stroke-width="0.045"
							/>
						</g>
						<line
							x1="-0.34"
							y1="2.2"
							x2="0.34"
							y2="2.2"
							stroke="var(--seat-0)"
							stroke-width="0.15"
							stroke-linecap="round"
						/>
					{/if}
					{#if settlement}
						<ellipse cx={x} cy="0.06" rx="0.27" ry="0.12" fill="rgb(0 0 0 / 0.32)" />
						<Sprite src={ART.src('settlement')} art={settlement} {x} y={0} tint="var(--seat-{s})" />
						<g
							transform="translate({x - 0.03} -0.02) scale(0.013) translate(-6 -6)"
							fill="var(--on-seat-{s})"
						>
							{#if prefs.seatShapes}{@html SHAPES[s]}{/if}
						</g>
					{/if}
					{#if city}
						<ellipse cx={x} cy="1.16" rx="0.3" ry="0.13" fill="rgb(0 0 0 / 0.32)" />
						<Sprite
							src={ART.src('city')}
							art={city}
							{x}
							y={1.1}
							scale={1.15}
							tint="var(--seat-{s})"
						/>
						<g
							transform="translate({x + 0.08} 1.08) scale(0.013) translate(-6 -6)"
							fill="var(--on-seat-{s})"
						>
							{#if prefs.seatShapes}{@html SHAPES[s]}{/if}
						</g>
					{/if}
					{#if road}
						<Sprite
							src={ART.src('road')}
							art={road}
							{x}
							y={2.2}
							rotate={s * 30}
							tint="var(--seat-{s})"
						/>
					{/if}
				{/each}
			</svg>
		</section>

		<section class="flex flex-col gap-2">
			<h2 class="text-sm font-semibold">Knights (idle on top, active below) and the robber</h2>
			<svg
				viewBox="-0.6 -0.4 8.2 3.2"
				class="w-full"
				role="img"
				aria-label="Knights of each rank, idle and active, in each seat colour, and the robber"
			>
				{#each [false, true] as active, row (row)}
					{#each RANKS as r, i (r)}
						{#each SEATS.slice(0, 3) as s (s)}
							<g transform="translate({0.1 + (i * 3 + s) * 0.72} {row * 1.4 + 1})">
								<Knight owner={s + i} rank={r} {active} />
							</g>
						{/each}
					{/each}
				{/each}
				{#if robber}
					<ellipse cx="6.95" cy="1.3" rx="0.2" ry="0.08" fill="rgb(0 0 0 / 0.5)" />
					<Sprite src={ART.src('robber')} art={robber} x={6.95} y={1.3} />
				{/if}
			</svg>
		</section>

		<section class="flex flex-wrap items-end gap-6">
			{#each HEXES as [t, name] (t)}
				{@const hex = ART.get(`hex-${t}`)}
				<figure class="flex flex-col items-center gap-2">
					<svg viewBox="-1.05 -1.05 2.1 2.1" class="w-32" role="img" aria-label="A {name} hex">
						{#if hex}<Sprite src={ART.src(`hex-${t}`)} art={hex} x={0} y={0} />{/if}
					</svg>
					<figcaption class="text-xs opacity-80">{name}</figcaption>
				</figure>
			{/each}
		</section>

		<section class="flex flex-wrap items-end gap-8">
			<figure class="flex flex-col items-center gap-2">
				<svg viewBox="-0.5 -0.5 1 1" class="w-24" role="img" aria-label="A forest card">
					{#if card}<Sprite src={ART.src('card-forest')} art={card} x={0} y={0} />{/if}
				</svg>
				<figcaption class="text-xs opacity-80">Forest card</figcaption>
			</figure>
			<figure class="flex flex-col items-center gap-2">
				<svg
					viewBox="-0.375 -0.375 0.75 0.75"
					class="w-20"
					role="img"
					aria-label="A die showing five"
				>
					{#if die}<Sprite src={ART.src('die-5')} art={die} x={0} y={0} />{/if}
				</svg>
				<figcaption class="text-xs opacity-80">Die</figcaption>
			</figure>
		</section>
	</div>
</div>
