<!--
	The beat playing on the board: a ring where a tile or follower landed; or a scored feature lit
	up, its points rising from it and its followers leaving for home.
-->
<script lang="ts">
	import {
		pieceKey,
		samePiece,
		type Follower as Placement,
		type Placed
	} from '#lib/engine/marchwall.js';
	import { anchor, SEAT_STEP, type Beat } from './beats.js';
	import { boost } from './camera.js';
	import { boardSpot } from './geometry.js';
	import Follower from './Follower.svelte';
	import Highlight from './Highlight.svelte';

	interface Props {
		board: Placed[];
		/** The followers on the board now, for a final count (the ones scored stay on it). */
		followers: Placement[];
		beat: Beat;
		/** Screen pixels per board unit: numbers grow as the board shrinks. */
		zoom: number;
	}
	let { board, followers, beat, zoom }: Props = $props();
	const size = $derived(34 * boost(zoom, 2.5));
	const lying = (f: Placement) => typeof f.piece === 'object' && 'meadow' in f.piece;

	/** The followers on the scored feature, as the points reach them: seat by seat, in turn. */
	const turns = $derived.by(() => {
		if (beat.kind !== 'score') return [];
		const on = beat.returned.length
			? beat.returned
			: followers.filter((f) =>
					beat.members.some((m) => m.tile === f.tile && samePiece(m.piece, f.piece))
				);
		return beat.seats.map((seat, i) => {
			const own = on.find((f) => f.seat === seat);
			const at = own ? boardSpot(board[own.tile], own.piece) : anchor(board, beat.members);
			return { seat, i, at: [at[0], at[1]] as [number, number] };
		});
	});
	/** When the followers that scored lift off: after every seat has had its turn. */
	const lift = $derived(beat.kind === 'score' ? SEAT_STEP * beat.seats.length + 200 : 0);
</script>

<g aria-hidden="true" pointer-events="none">
	{#if beat.kind === 'land'}
		<rect class="land" x={beat.x * 100} y={beat.y * 100} width="100" height="100" rx="4" />
	{:else if beat.kind === 'send' && board[beat.tile]}
		{@const p = board[beat.tile]}
		{@const s = boardSpot(p, beat.piece)}
		<circle class="land slow" cx={p.x * 100 + 50} cy={p.y * 100 + 50} r="48" />
		{#if beat.stays}
			<g class="drop">
				<Follower
					seat={beat.seat}
					x={s[0]}
					y={s[1] + 5}
					lying={typeof beat.piece === 'object' && 'meadow' in beat.piece}
					scale={boost(zoom)}
				/>
			</g>
		{/if}
	{:else if beat.kind === 'score' && beat.members.every((m) => board[m.tile])}
		<Highlight
			{board}
			members={beat.members}
			colour={beat.seats.length ? `var(--seat-${beat.seats[0]})` : 'var(--mw-ghost)'}
		/>
		{#each beat.returned as f (`${f.seat}:${f.tile}:${pieceKey(f.piece)}`)}
			{@const s = boardSpot(board[f.tile], f.piece)}
			<g class="home" style="animation-delay: {lift}ms">
				<Follower seat={f.seat} x={s[0]} y={s[1] + 5} lying={lying(f)} scale={boost(zoom)} />
			</g>
		{/each}
		{#each turns as t (t.seat)}
			<circle
				class="ring"
				style="animation-delay: {t.i * SEAT_STEP}ms; stroke: var(--seat-{t.seat})"
				cx={t.at[0]}
				cy={t.at[1]}
				r="16"
			/>
			<g class="rise" style="animation-delay: {t.i * SEAT_STEP}ms">
				<text x={t.at[0]} y={t.at[1] - 14} font-size={size} fill="var(--seat-{t.seat})">
					+{beat.points}
				</text>
			</g>
		{/each}
	{/if}
</g>

<style>
	.land {
		fill: none;
		stroke: var(--mw-legal);
		stroke-width: 5;
		animation: pulse 0.9s ease-out forwards;
		transform-box: fill-box;
		transform-origin: center;
	}
	.land.slow {
		animation-duration: 1.2s;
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
		animation: rise 1.9s ease-out both;
	}
	.ring {
		fill: none;
		stroke-width: 4;
		animation: ring 1s ease-out both;
		transform-box: fill-box;
		transform-origin: center;
	}
	.home {
		animation: home 1s ease-in forwards;
	}
	.drop {
		animation: drop 0.5s ease-out both;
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
	@keyframes ring {
		from {
			transform: scale(0.6);
			opacity: 0;
		}
		30% {
			opacity: 1;
		}
		to {
			transform: scale(1.5);
			opacity: 0;
		}
	}
	@keyframes drop {
		from {
			transform: translateY(-14px);
			opacity: 0;
		}
		to {
			transform: none;
			opacity: 1;
		}
	}
	@keyframes rise {
		from {
			transform: translateY(14px);
			opacity: 0;
		}
		15% {
			opacity: 1;
		}
		80% {
			opacity: 1;
		}
		to {
			transform: translateY(-34px);
			opacity: 0.9;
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
		.ring,
		.drop,
		.home {
			animation: none;
		}
		.ring {
			display: none;
		}
		.home {
			opacity: 0.45;
		}
	}
</style>
