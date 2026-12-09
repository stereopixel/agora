<!--
	Box art for a game: a small scene on the game's own colour. Games still in the works get an
	abstract sketch of what they'll be.
-->
<script lang="ts">
	import type { GameId } from '#lib/engine/index.js';
	import Card from './Card.svelte';

	interface Props {
		game: GameId;
		class?: string;
	}
	let { game, class: klass = '' }: Props = $props();

	const fan = [
		{ suit: 'spades', rank: 12 },
		{ suit: 'hearts', rank: 14 },
		{ suit: 'hearts', rank: 7 }
	] as const;
</script>

<div
	class="relative overflow-hidden {klass || 'aspect-[16/10]'}"
	style="background: radial-gradient(130% 100% at 30% 0%, var(--game-{game}), var(--game-{game}-2))"
	aria-hidden="true"
>
	{#if game === 'hearts'}
		<svg
			viewBox="0 0 24 24"
			class="absolute -top-[18%] -right-[8%] w-[60%] opacity-[0.12]"
			fill="white"
		>
			<path
				d="M12 21.2c-.4 0-7.6-4.5-9.6-9.1C1 8.6 3 4.6 6.7 4.6c2.2 0 3.6 1.2 4.4 2.6.1.2.3.3.9.3s.8-.1.9-.3c.8-1.4 2.2-2.6 4.4-2.6 3.7 0 5.7 4 4.3 7.5-2 4.6-9.2 9.1-9.6 9.1z"
			/>
		</svg>
		<div class="absolute inset-x-0 bottom-[-22%] flex justify-center">
			{#each fan as f, i (i)}
				<div
					class="cover-card w-[24%]"
					style="--r: {(i - 1) * 12}deg; --y: {i === 1 ? -8 : 2}%; margin-left: {i ? '-8%' : '0'}"
				>
					<Card face={f} class="w-full" />
				</div>
			{/each}
		</div>
	{:else if game === 'quayside'}
		<svg viewBox="0 0 160 100" class="absolute inset-0 size-full">
			<!-- a corner of the town on the quay -->
			<rect x="18" y="14" width="124" height="62" rx="6" fill="white" opacity="0.14" />
			{#each [0, 1, 2, 3, 4, 5] as x (x)}
				{#each [0, 1, 2] as y (y)}
					{@const t = [9, 9, 4, null, 2, 2, 9, null, 4, 7, 7, 2, null, 4, 7, 11, 11, 11][y * 6 + x]}
					<rect
						x={24 + x * 19.5}
						y={20 + y * 17.5}
						width="17"
						height="15.5"
						rx="2.5"
						fill={t === null ? 'white' : `var(--trade-${t})`}
						opacity={t === null ? 0.3 : 1}
						stroke="white"
						stroke-opacity={t === null ? 0 : 0.85}
						stroke-width="1.2"
					/>
				{/each}
			{/each}
			<rect x="12" y="80" width="136" height="3" rx="1.5" fill="white" opacity="0.45" />
			<path
				d="M16 92c6-3 12-3 18 0s12 3 18 0 12-3 18 0 12 3 18 0 12-3 18 0 12 3 18 0 12-3 18 0"
				stroke="white"
				stroke-opacity="0.3"
				stroke-width="2"
				fill="none"
				stroke-linecap="round"
			/>
		</svg>
	{:else if game === 'briarwood'}
		<svg viewBox="0 0 120 80" class="absolute inset-0 size-full">
			<!-- forest patches, paths between three glades, an eagle and a mill wheel -->
			<path d="M10 70 30 30 60 62zM62 18 100 14 92 58z" fill="var(--bw-forest)" opacity="0.85" />
			<path
				d="M30 30 60 62 92 58M30 30 82 22 92 58"
				stroke="var(--bw-path)"
				stroke-width="3"
				stroke-linecap="round"
				fill="none"
				opacity="0.9"
			/>
			<path
				d="M8 50q20 10 40 2t44 8"
				stroke="var(--bw-river)"
				stroke-width="3"
				fill="none"
				opacity="0.8"
			/>
			{#each [[30, 30, 'fox'], [60, 62, 'rabbit'], [92, 58, 'mouse'], [82, 22, 'fox']] as [x, y, s], i (i)}
				<circle
					cx={x}
					cy={y}
					r="8"
					fill="var(--bw-glade)"
					stroke="var(--bw-{s})"
					stroke-width="2.5"
				/>
			{/each}
			<circle cx="30" cy="30" r="3.4" fill="white" opacity="0.9" />
			<path d="M57 65c1-3 3-5 6-5l2-3-3 1c-3 0-5 3-5 7z" fill="var(--bw-glade-ink)" />
		</svg>
	{:else if game === 'driftwake'}
		<svg viewBox="0 0 120 80" class="absolute inset-0 size-full">
			<!-- a ship's wake across the stars, three contract cards and an amber hazard die -->
			{#each [[12, 14], [40, 8], [70, 18], [104, 10], [96, 34], [20, 46], [58, 40], [110, 60], [8, 70]] as [x, y], i (i)}
				<circle cx={x} cy={y} r={i % 3 === 0 ? 1.2 : 0.8} fill="white" opacity="0.7" />
			{/each}
			<path
				d="M6 64c20-10 40-14 64-24s30-14 42-22"
				stroke="white"
				stroke-opacity="0.35"
				stroke-width="3"
				fill="none"
				stroke-linecap="round"
			/>
			<path d="M100 20l12-6-4 11z" fill="white" opacity="0.9" />
			{#each [[24, 22, 'reactor'], [46, 28, 'shield'], [68, 34, 'damage']] as [x, y, r], i (i)}
				<rect
					x={x as number}
					y={y as number}
					width="18"
					height="25"
					rx="2.5"
					fill="var(--dw-card)"
					transform="rotate({-8 + i * 8} {(x as number) + 9} {(y as number) + 12})"
				/>
				<rect
					x={x as number}
					y={y as number}
					width="18"
					height="5"
					rx="2"
					fill="var(--dw-{r})"
					transform="rotate({-8 + i * 8} {(x as number) + 9} {(y as number) + 12})"
				/>
			{/each}
			<rect x="86" y="50" width="16" height="16" rx="3" fill="var(--dw-hazard)" />
			<circle cx="90.5" cy="54.5" r="1.6" fill="var(--dw-hazard-ink)" />
			<circle cx="97.5" cy="61.5" r="1.6" fill="var(--dw-hazard-ink)" />
		</svg>
	{:else if game === 'dustreach'}
		<svg viewBox="-4 -2.6 8 5.2" class="absolute inset-0 size-full">
			<!-- red hexes, a rail line across them and something violet alliance behind -->
			{#each [[-1.73, 0.5, 'outback'], [0, 0.5, 'hills'], [1.73, 0.5, 'outback'], [-0.87, 2, 'coastal'], [0.87, 2, 'outback'], [-0.87, -1, 'hills'], [0.87, -1, 'outback']] as [x, y, t], i (i)}
				<polygon
					points={[0, 1, 2, 3, 4, 5]
						.map((k) => {
							const a = ((60 * k - 30) * Math.PI) / 180;
							return `${(x as number) + 0.94 * Math.cos(a)},${(y as number) + 0.94 * Math.sin(a)}`;
						})
						.join(' ')}
					fill="var(--dr-{t})"
					opacity="0.9"
				/>
			{/each}
			<path
				d="M-1.73 0.5 L0 0.5 L0.87 2"
				stroke="white"
				stroke-width="0.2"
				stroke-linecap="round"
				fill="none"
			/>
			<circle cx="0.87" cy="-1" r="0.55" fill="var(--dr-sleeper)" opacity="0.85" />
			<path
				d="M0.55-1.3q.3-.5.6 0M0.5-1q.37.45.74 0"
				stroke="white"
				stroke-width="0.08"
				fill="none"
				opacity="0.8"
			/>
		</svg>
	{:else if game === 'marchwall'}
		<svg viewBox="0 0 120 80" class="absolute inset-0 size-full">
			<!-- three tiles on open ground: a road, a walled town with its banner, a priory -->
			<g stroke="var(--mw-edge)" stroke-width="0.8">
				<rect x="10" y="18" width="34" height="34" fill="var(--mw-meadow)" />
				<rect x="10" y="33" width="34" height="5" fill="var(--mw-road)" />
				<rect x="43" y="18" width="34" height="34" fill="var(--mw-meadow)" />
				<rect x="43" y="18" width="34" height="9" fill="var(--mw-town)" />
				<rect x="60" y="20" width="1.2" height="10" fill="var(--mw-priory-ink)" stroke="none" />
				<path d="M61.2 20.5l6 2.2-6 2.2z" fill="var(--mw-banner)" stroke="none" />
				<rect x="76" y="18" width="34" height="34" fill="var(--mw-meadow)" />
				<rect x="85" y="27" width="16" height="16" fill="var(--mw-priory)" />
				<rect x="92.5" y="29" width="1.6" height="12" fill="var(--mw-priory-ink)" stroke="none" />
				<rect x="88" y="34" width="9" height="1.6" fill="var(--mw-priory-ink)" stroke="none" />
			</g>
			<circle cx="27" cy="35.5" r="3.4" fill="var(--seat-0)" stroke="white" stroke-width="1" />
		</svg>
	{:else if game === 'taproom'}
		<svg viewBox="0 0 120 80" class="absolute inset-0 size-full">
			<!-- a bar top, a foaming mug, two dice and a few Thalers -->
			<rect y="52" width="120" height="28" fill="var(--tp-wood-2)" />
			<rect y="50" width="120" height="4" fill="var(--tp-wood)" />
			<rect
				x="44"
				y="22"
				width="22"
				height="30"
				rx="3"
				fill="var(--tp-beer)"
				stroke="var(--tp-beer-edge)"
				stroke-width="1.5"
			/>
			<path
				d="M66 28h6a5 5 0 0 1 0 14h-6"
				fill="none"
				stroke="var(--tp-beer-edge)"
				stroke-width="2.5"
			/>
			<path d="M42 24a7 7 0 0 1 12-5 7 7 0 0 1 12 5z" fill="var(--tp-paper)" />
			<rect
				x="82"
				y="38"
				width="14"
				height="14"
				rx="2.5"
				fill="var(--tp-die)"
				stroke="var(--tp-wood-edge)"
				stroke-width="0.8"
			/>
			<circle cx="86" cy="42" r="1.3" fill="var(--tp-pip)" /><circle
				cx="92"
				cy="48"
				r="1.3"
				fill="var(--tp-pip)"
			/>
			<rect
				x="22"
				y="40"
				width="12"
				height="12"
				rx="2.2"
				fill="var(--seat-0)"
				stroke="var(--tp-wood-edge)"
				stroke-width="0.8"
			/>
			<circle cx="26" cy="44" r="1.2" fill="white" /><circle
				cx="30"
				cy="48"
				r="1.2"
				fill="white"
			/><circle cx="28" cy="46" r="1.2" fill="white" />
			<circle
				cx="100"
				cy="50"
				r="4.5"
				fill="var(--tp-gold)"
				stroke="var(--tp-gold-edge)"
				stroke-width="1.2"
			/>
			<circle
				cx="108"
				cy="52"
				r="4.5"
				fill="var(--tp-gold)"
				stroke="var(--tp-gold-edge)"
				stroke-width="1.2"
			/>
		</svg>
	{:else}
		<svg viewBox="-6 -4.6 12 7.5" class="absolute inset-0 size-full">
			<!-- a few hexes of the island, a settlement and a road, the robber alliance -->
			{#each [[-1.73, 0, 'forest'], [0, 0, 'fields'], [1.73, 0, 'mountain'], [-0.87, 1.5, 'hills'], [0.87, 1.5, 'pasture'], [-2.6, 1.5, 'fields'], [2.6, 1.5, 'forest']] as [x, y, t], i (i)}
				<polygon
					points={[0, 1, 2, 3, 4, 5]
						.map((k) => {
							const a = ((60 * k - 30) * Math.PI) / 180;
							return `${(x as number) + 0.94 * Math.cos(a)},${(y as number) + 0.94 * Math.sin(a)}`;
						})
						.join(' ')}
					fill="var(--eh-{t})"
					opacity="0.92"
				/>
			{/each}
			<path d="M-0.87 0.5 L0 1" stroke="white" stroke-width="0.2" stroke-linecap="round" />
			<path d="M-1.07 0.35h0.4v-0.3l-0.2-0.18-0.2 0.18z" fill="white" />
			<path
				d="M1.2-1.1c-.5-.3-.4-1 .2-1 .1-.6.9-.7 1.2-.2.5-.2 1 .3.8.8.4.3.1 1-.4.8"
				fill="white"
				opacity="0.35"
			/>
		</svg>
	{/if}
</div>

<style>
	.cover-card {
		transform: translateY(var(--y)) rotate(var(--r));
		transform-origin: 50% 120%;
	}
</style>
