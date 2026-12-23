<!--
	A city track goes up a level (`story.ts`): its emblem, the five levels with the new one filling
	in, and what the level gives, held up over the board, then drawn into the player's card. The tracks
	decide the game, so a level is never only a number changing.
-->
<script lang="ts">
	import { paced } from '#lib/design/motion/paced.svelte.js';
	import { litStyle } from '#lib/design/table/seats.js';
	import { MAX_LEVEL, TRACK_NAMES, type Track } from '#lib/engine/ashfleet.js';
	import { useArt } from '#lib/skins/art.js';
	import { levelGives } from '../explain.js';
	import { leaveTo } from '#lib/design/motion/leave.js';
	import { paint } from '../paint.js';

	interface Props {
		seat: number;
		who: string;
		track: Track;
		level: number;
		ms: number;
		pace: number;
	}
	let { seat, who, track, level, ms, pace }: Props = $props();
	const art = useArt('emberholm');
</script>

<div class="over" aria-hidden="true" {@attach paced}>
	<div
		class="leaving"
		use:leaveTo={{
			to: [`[data-mat-seat="${seat}"]`],
			at: (ms - 400) / pace,
			ms: 380 / pace
		}}
	>
		<div class="card pop-sheet" style="{litStyle(seat)}; --c: var(--ash-{track})">
			<span class="who">{who}</span>
			<div class="top">
				<img src={paint.part(art(), `event-${track}`)} alt="" />
				<span class="name">
					<b>{TRACK_NAMES[track]}</b>
					<span class="level">Level {level}</span>
				</span>
			</div>
			<div class="steps">
				{#each { length: MAX_LEVEL } as _, l (l)}
					<i class:on={l < level - 1} class:new={l === level - 1}>{l + 1}</i>
				{/each}
			</div>
			<p>{levelGives(track, level)}</p>
		</div>
	</div>
</div>

<style>
	.over {
		position: absolute;
		inset: 0;
		z-index: 20;
		display: grid;
		place-items: center;
		padding: 0.5rem;
		pointer-events: none;
	}
	.leaving {
		width: min(21rem, 100%);
	}
	.card {
		display: grid;
		gap: 0.6rem;
		padding: 0 1.1rem 1rem;
		animation: enter 0.34s cubic-bezier(0.3, 1.5, 0.5, 1) both;
	}
	.who {
		margin: 0 -1.1rem;
		background: var(--lit-tag);
		padding: 0.4rem 1.1rem;
		color: var(--lit-ink);
		font: 800 1rem/1.3 var(--font-brand);
	}
	.top {
		display: flex;
		align-items: center;
		gap: 0.7rem;
	}
	img {
		width: 3.8rem;
		height: 3.8rem;
		animation: turn 0.6s cubic-bezier(0.3, 1.4, 0.5, 1) 0.25s both;
	}
	.name {
		display: grid;
		font-family: var(--font-brand);
		line-height: 1.1;
	}
	.name b {
		font-size: 1.7rem;
		font-weight: 800;
	}
	.level {
		font-size: 1.1rem;
		font-weight: 700;
	}
	.steps {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		gap: 0.3rem;
	}
	.steps i {
		position: relative;
		display: grid;
		height: 2rem;
		overflow: hidden;
		place-items: center;
		border-radius: 0.5rem;
		background: var(--surface-2);
		color: var(--ink-soft);
		font: 800 1rem/1 var(--font-brand);
	}
	.steps :is(.on, .new) {
		color: var(--ash-ink, var(--night));
	}
	.steps .on {
		background: var(--c);
	}
	.steps .new {
		z-index: 1;
		background: linear-gradient(var(--c) 0 0) no-repeat left / 0% 100% var(--surface-2);
		animation:
			fill 0.45s ease-out 0.5s forwards,
			pop 0.4s cubic-bezier(0.3, 1.8, 0.5, 1) 0.9s;
	}
	p {
		font-size: 0.95rem;
		font-weight: 600;
		line-height: 1.35;
	}
	@keyframes enter {
		0% {
			opacity: 0;
			transform: translateY(1.5rem) scale(0.7);
		}
	}
	@keyframes turn {
		0% {
			transform: rotate(-200deg) scale(0.4);
		}
	}
	@keyframes fill {
		100% {
			background-size: 100% 100%;
		}
	}
	@keyframes pop {
		40% {
			transform: scale(1.35);
		}
	}
</style>
