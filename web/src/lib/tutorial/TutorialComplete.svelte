<!--
	Wrap-up dialog shown once the scripted tutorial match finishes: recaps what the learner
	practiced, shows the completed goals, and links straight into Practice or Hosting a table.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import type { GoalItem } from './GoalTracker.svelte';
	import type { TutorialMeta } from './types.js';

	interface Props {
		gameId: string;
		gameName: string;
		learned: string[];
		goals: GoalItem[];
		nextTutorial?: TutorialMeta | null;
		hasMultiple?: boolean;
		/** The scripted game was played to its end. */
		whole?: boolean;
		onInspectBoard?: () => void;
	}

	let {
		gameId,
		gameName,
		learned,
		goals,
		nextTutorial = null,
		hasMultiple = false,
		whole = true,
		onInspectBoard
	}: Props = $props();
</script>

<div
	class="backdrop"
	role="dialog"
	aria-modal="true"
	aria-label="Tutorial complete"
	data-tut-complete
>
	<div class="card">
		<p class="eyebrow">
			<Icon name="trophy" size={16} />
			Tutorial complete
		</p>
		<h2 class="title">You're ready to play {gameName}!</h2>
		<p class="lead">
			{whole
				? 'You played through a full match from first turn to final scoring.'
				: 'You played every kind of turn.'} Here's what you covered:
		</p>

		{#if goals.length}
			<ul class="goals">
				{#each goals as g (g.id)}
					<li class:done={g.done}>
						<span>{g.done ? '✓' : '○'}</span>
						<span>{g.label}</span>
						{#if g.detail}<span class="detail">{g.detail}</span>{/if}
					</li>
				{/each}
			</ul>
		{/if}

		{#if learned.length}
			<ul class="learned">
				{#each learned as item, i (i)}
					<li>{item}</li>
				{/each}
			</ul>
		{/if}

		<div class="actions">
			{#if nextTutorial}
				<a
					class="btn-accent"
					href="/tutorial?game={gameId}&id={nextTutorial.id}"
					data-tut-next-tutorial={nextTutorial.id}
				>
					<Icon name="book" size={18} />
					Next: {nextTutorial.title} →
				</a>
			{/if}
			<a
				class={nextTutorial ? 'btn-secondary' : 'btn-accent'}
				href="/room?practice=1&game={gameId}"
			>
				<Icon name="bot" size={18} />
				Play with bots
			</a>
			<a class="btn-secondary" href="/?host={gameId}">Host a table</a>
			{#if hasMultiple}
				<a class="btn-ghost" href="/tutorial?game={gameId}">All tutorials</a>
			{/if}
			{#if onInspectBoard}
				<button type="button" class="btn-ghost" onclick={onInspectBoard}>View final board</button>
			{/if}
			<a class="btn-ghost" href="/">Home</a>
		</div>
	</div>
</div>

<style>
	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 55;
		display: grid;
		place-items: center;
		padding: 1rem;
		background: rgba(10, 12, 16, 0.62);
		backdrop-filter: blur(3px);
	}
	.card {
		width: min(30rem, 100%);
		max-height: 90dvh;
		overflow-y: auto;
		padding: 1.5rem;
		border-radius: 1.25rem;
		border: 1.5px solid color-mix(in srgb, var(--accent, #f5b942) 55%, var(--plate-edge, #444));
		background: var(--plate, #1b1d22);
		color: var(--on-plate, #f4f1ea);
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
	}
	.eyebrow {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0;
		font-size: 0.78rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--accent, #f5b942);
	}
	.title {
		margin: 0.4rem 0 0;
		font-family: var(--font-brand, inherit);
		font-size: 1.45rem;
		font-weight: 800;
		line-height: 1.2;
	}
	.lead {
		margin: 0.5rem 0 0;
		font-size: 0.92rem;
		line-height: 1.45;
		opacity: 0.85;
	}
	.goals {
		margin: 1rem 0 0;
		padding: 0.75rem 0.9rem;
		list-style: none;
		border-radius: 0.75rem;
		background: rgba(255, 255, 255, 0.06);
		display: grid;
		gap: 0.35rem;
	}
	.goals li {
		display: flex;
		gap: 0.5rem;
		font-size: 0.88rem;
	}
	.goals li.done {
		color: #8ee59b;
	}
	.detail {
		margin-left: auto;
		opacity: 0.75;
		font-variant-numeric: tabular-nums;
	}
	.learned {
		margin: 0.9rem 0 0;
		padding-left: 1.15rem;
		display: grid;
		gap: 0.35rem;
		font-size: 0.88rem;
		line-height: 1.4;
		opacity: 0.9;
	}
	.actions {
		margin-top: 1.25rem;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
</style>
