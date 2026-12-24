<!--
	The final count on the map (`closing.ts`): what is being counted keeps its light in its owner's
	colour while the rest steps back, and one number after another shows on each feature that pays;
	for a field, on every finished town beside it, outlined with its number.
-->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { seatVar } from '#lib/design/table/seats.js';
	import type { Follower, Placed } from '#lib/engine/marchwall.js';
	import { boost } from './camera.js';
	import type { CountScene } from './closing.js';
	import FeatureShape from './FeatureShape.svelte';
	import { hasMember } from './features.js';
	import { boardSpot, type Pt } from './geometry.js';
	import { placeTags } from './tag-spots.js';

	interface Props {
		scene: CountScene;
		board: readonly Placed[];
		followers: readonly Follower[];
		/** Screen pixels per board unit. */
		zoom: number;
	}
	let { scene, board, followers, zoom }: Props = $props();

	/** A number's height, and its width by its text (screen pixels). */
	const H = 21;
	const wide = (points: number) => 12 + 9 * `+${points}`.length;
	/** The zoom in half-octave steps: numbers keep their places through a small zoom. */
	const step = $derived(2 ** (Math.floor(Math.log2(zoom) * 2) / 2));
	const spots = $derived(
		placeTags(
			board,
			scene.pays.map((p) => ({ members: p.members, w: wide(p.points) / step })),
			H / step,
			followers
				.filter((f) => scene.features.some((members) => hasMember({ members }, f)))
				.map((f): Pt => boardSpot(board[f.tile], f.piece)),
			28 * boost(step)
		)
	);
	const colour = $derived(seatVar(scene.seat));
	const FAR = 20000;
</script>

<g pointer-events="none" {@attach paced}>
	<mask
		id="mw-counted"
		maskUnits="userSpaceOnUse"
		x={-FAR}
		y={-FAR}
		width={2 * FAR}
		height={2 * FAR}
	>
		<rect x={-FAR} y={-FAR} width={2 * FAR} height={2 * FAR} fill="white" />
		{#each scene.features as members, i (i)}
			<FeatureShape {board} {members} colour="black" />
		{/each}
		{#each scene.pays.filter((p) => p.town) as p, i (i)}
			<g class="show" style:animation-delay="{p.at}ms">
				<FeatureShape {board} members={p.members} colour="black" />
			</g>
		{/each}
	</mask>
	<rect class="veil" x={-FAR} y={-FAR} width={2 * FAR} height={2 * FAR} mask="url(#mw-counted)" />
	<g class="tint">
		{#each scene.features as members, i (i)}
			<FeatureShape {board} {members} {colour} fill={0.55} edge={5} />
		{/each}
	</g>
	{#each scene.pays as p, i (i)}
		{#if p.town}
			<g class="show" style:animation-delay="{p.at}ms">
				<FeatureShape {board} members={p.members} colour="var(--mw-edge)" fill={0} edge={9} />
				<FeatureShape {board} members={p.members} colour="var(--mw-legal)" fill={0.18} edge={5} />
			</g>
		{/if}
	{/each}
	{#each scene.pays as p, i (i)}
		{@const w = wide(p.points)}
		<g transform="translate({spots[i][0]} {spots[i][1]}) scale({1 / zoom})">
			<g class="pop" data-counted={p.points} style:animation-delay="{p.at}ms">
				<rect
					x={-w / 2}
					y={-H / 2}
					width={w}
					height={H}
					rx="5"
					style:fill={seatVar(scene.seat, 'tag')}
				/>
				<text y="5" style:fill={seatVar(scene.seat, 'on')}>+{p.points}</text>
			</g>
		</g>
	{/each}
</g>

<style>
	.veil {
		fill: var(--night);
		fill-opacity: 0.34;
	}
	.tint,
	.show {
		animation: show 220ms ease-out backwards;
	}
	.pop {
		animation: pop 260ms cubic-bezier(0.3, 1.6, 0.6, 1) backwards;
	}
	.pop rect {
		stroke: var(--mw-legal);
		stroke-width: 1.5;
	}
	text {
		font: 800 14px var(--font-brand);
		text-anchor: middle;
	}
	@keyframes show {
		from {
			opacity: 0;
		}
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.3);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.tint,
		.show,
		.pop {
			animation: none;
		}
	}
</style>
