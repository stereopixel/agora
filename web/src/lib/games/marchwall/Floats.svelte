<!--
	The beat playing on the board: a ring where a tile or follower landed; or a scored feature lit
	up, its points rising from it and its followers leaving for home.
-->
<script lang="ts">
	import { pieceKey, type Placed } from '#lib/engine/marchwall.js';
	import { anchor, type Beat } from './beats.js';
	import { boost } from './camera.js';
	import { boardSpot } from './geometry.js';
	import Follower from './Follower.svelte';
	import Highlight from './Highlight.svelte';

	interface Props {
		board: Placed[];
		beat: Beat;
		/** Screen pixels per board unit: numbers grow as the board shrinks. */
		zoom: number;
	}
	let { board, beat, zoom }: Props = $props();
	const size = $derived(34 * boost(zoom, 2.5));
</script>

<g aria-hidden="true" pointer-events="none">
	{#if beat.kind === 'land'}
		<rect class="land" x={beat.x * 100} y={beat.y * 100} width="100" height="100" rx="4" />
	{:else if beat.kind === 'send' && board[beat.tile]}
		{@const p = board[beat.tile]}
		<circle class="land" cx={p.x * 100 + 50} cy={p.y * 100 + 50} r="48" />
	{:else if beat.kind === 'score' && beat.members.every((m) => board[m.tile])}
		{@const at = anchor(board, beat.members)}
		<Highlight
			{board}
			members={beat.members}
			colour={beat.seats.length ? `var(--seat-${beat.seats[0]})` : 'var(--mw-ghost)'}
		/>
		{#each beat.returned as f (`${f.seat}:${f.tile}:${pieceKey(f.piece)}`)}
			{@const s = boardSpot(board[f.tile], f.piece)}
			<g class="home"><Follower seat={f.seat} x={s[0]} y={s[1] + 5} /></g>
		{/each}
		{#if beat.seats.length}
			<g class="rise">
				{#each beat.seats as seat, i (seat)}
					<text
						x={at[0] + (i - (beat.seats.length - 1) / 2) * size * 1.3}
						font-size={size}
						y={at[1]}
						fill="var(--seat-{seat})"
					>
						+{beat.points}
					</text>
				{/each}
			</g>
		{/if}
	{/if}
</g>

<style>
	.land {
		fill: none;
		stroke: var(--mw-legal);
		stroke-width: 5;
		animation: pulse 0.65s ease-out forwards;
		transform-box: fill-box;
		transform-origin: center;
	}
	text {
		font-weight: 800;
		text-anchor: middle;
		paint-order: stroke;
		stroke: var(--surface);
		stroke-width: 7px;
		stroke-linejoin: round;
	}
	.rise {
		animation: rise 1.7s ease-out forwards;
	}
	.home {
		animation: home 1.2s ease-in forwards;
	}
	@keyframes pulse {
		from {
			transform: scale(1.18);
			opacity: 1;
		}
		to {
			transform: scale(1);
			opacity: 0;
		}
	}
	@keyframes rise {
		from {
			transform: translateY(14px);
			opacity: 0;
		}
		20% {
			opacity: 1;
		}
		to {
			transform: translateY(-34px);
		}
	}
	@keyframes home {
		to {
			transform: translateY(-26px);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.land,
		.rise,
		.home {
			animation: none;
		}
		.home {
			opacity: 0.45;
		}
	}
</style>
