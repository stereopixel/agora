<!--
	Selector shown at `/tutorial?game=<id>` when a game offers multiple tutorials (e.g. Briarwood's
	asymmetric factions). Shows completion badges from localStorage and links straight into each
	guided match.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import { completedTutorials } from './session.svelte.js';
	import type { TutorialMeta } from './types.js';

	interface Props {
		gameName: string;
		tutorials: TutorialMeta[];
	}

	let { gameName, tutorials }: Props = $props();
	const done = $derived(completedTutorials());
</script>

<main class="picker-shell" data-tut-picker>
	<div class="picker-card">
		<div class="top-row">
			<a class="back-link" href="/">← Back to Agora</a>
		</div>

		<p class="eyebrow">
			<Icon name="book" size={15} />
			Interactive tutorials
		</p>
		<h1 class="title">Learn {gameName}</h1>
		<p class="lead">
			Each faction plays by its own rules. Pick a short guided match below — we recommend starting
			with the first one if you're new to {gameName}.
		</p>

		<ul class="list">
			{#each tutorials as t, i (t.id)}
				{@const completed = done.has(t.id)}
				<li>
					<a
						class="item"
						class:completed
						href="/tutorial?game={t.game}&id={t.id}"
						data-tut-pick={t.id}
					>
						<div class="item-head">
							<span class="num">{i + 1}</span>
							<span class="item-title">{t.title}</span>
							{#if completed}
								<span class="badge done">✓ Done</span>
							{:else if t.tag}
								<span class="badge tag">{t.tag}</span>
							{/if}
							<span class="duration">{t.duration}</span>
						</div>
						<p class="item-summary">{t.summary}</p>
					</a>
				</li>
			{/each}
		</ul>
	</div>
</main>

<style>
	.picker-shell {
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: 1.5rem 1rem;
		background: var(--bg, #13151a);
		color: var(--ink, #f4f1ea);
	}
	.picker-card {
		width: min(38rem, 100%);
		padding: 1.75rem;
		border-radius: 1.25rem;
		border: 1px solid var(--plate-edge, rgba(255, 255, 255, 0.14));
		background: var(--plate, #1b1d22);
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
	}
	.top-row {
		margin-bottom: 1rem;
	}
	.back-link {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-size: 0.85rem;
		font-weight: 600;
		color: var(--ink-soft, rgba(244, 241, 234, 0.72));
		text-decoration: none;
	}
	.back-link:hover {
		color: var(--ink, #f4f1ea);
		text-decoration: underline;
	}
	.eyebrow {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		margin: 0;
		font-size: 0.78rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--accent, #f5b942);
	}
	.title {
		margin: 0.35rem 0 0;
		font-family: var(--font-brand, inherit);
		font-size: 1.6rem;
		font-weight: 800;
		line-height: 1.15;
	}
	.lead {
		margin: 0.5rem 0 0;
		font-size: 0.92rem;
		line-height: 1.5;
		opacity: 0.82;
	}
	.list {
		margin: 1.25rem 0 0;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 0.65rem;
	}
	.item {
		display: block;
		padding: 0.95rem 1.05rem;
		border-radius: 0.9rem;
		border: 1.5px solid rgba(255, 255, 255, 0.12);
		background: rgba(255, 255, 255, 0.035);
		color: inherit;
		text-decoration: none;
		transition:
			border-color 0.15s ease,
			background 0.15s ease,
			transform 0.15s ease;
	}
	.item:hover {
		border-color: color-mix(in srgb, var(--accent, #f5b942) 70%, white);
		background: rgba(255, 255, 255, 0.07);
		transform: translateY(-1px);
	}
	.item.completed {
		border-color: rgba(142, 229, 155, 0.38);
	}
	.item-head {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		flex-wrap: wrap;
	}
	.num {
		display: inline-grid;
		place-items: center;
		width: 1.5rem;
		height: 1.5rem;
		border-radius: 999px;
		font-size: 0.78rem;
		font-weight: 800;
		background: color-mix(in srgb, var(--accent, #f5b942) 22%, transparent);
		color: var(--accent, #f5b942);
	}
	.item-title {
		font-weight: 700;
		font-size: 1rem;
	}
	.badge {
		padding: 0.12rem 0.5rem;
		border-radius: 999px;
		font-size: 0.72rem;
		font-weight: 700;
		letter-spacing: 0.02em;
	}
	.badge.tag {
		background: color-mix(in srgb, var(--accent, #f5b942) 20%, transparent);
		color: var(--accent, #f5b942);
	}
	.badge.done {
		background: rgba(142, 229, 155, 0.16);
		color: #8ee59b;
	}
	.duration {
		margin-left: auto;
		font-size: 0.8rem;
		opacity: 0.7;
		font-variant-numeric: tabular-nums;
	}
	.item-summary {
		margin: 0.45rem 0 0;
		font-size: 0.86rem;
		line-height: 1.45;
		opacity: 0.82;
	}
</style>
