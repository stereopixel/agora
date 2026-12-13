<!--
	A two-faced reference card (M16 table standard): the front is for playing (abilities, the turn
	step by step, tracks), the back for learning (pieces, setup, how it plays). Labelled tabs and a
	turn button flip it; both faces share one grid cell, so the card keeps the taller face's size
	and never jumps. The hidden face is inert. It turns in 3D, or cross-fades under reduced motion.

	The header is cloth in `cloth` (a colour token) with `--bw-on-cloth`-style light ink
	(`onCloth`); the faces are parchment with their own ink.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';

	interface Props {
		title: string;
		/** A line under the title: "Eagles who rule by Edict". */
		subtitle?: string;
		/** The header's cloth colour, a CSS colour from a token (`var(--bw-eagles)`). */
		cloth: string;
		/** Ink on the cloth (`var(--bw-on-cloth)`). */
		onCloth?: string;
		/** A picture left of the title (a portrait). */
		crest?: Snippet;
		front: Snippet;
		back: Snippet;
		labels?: [string, string];
		/** Which face shows; bindable. */
		face?: 'front' | 'back';
		class?: string;
	}
	let {
		title,
		subtitle,
		cloth,
		onCloth = 'var(--on-plate)',
		crest,
		front,
		back,
		labels = ['Play', 'Learn'],
		face = $bindable('front'),
		class: klass = ''
	}: Props = $props();
	const fade = $derived(prefersReducedMotion.current);
	const id = $props.id();
</script>

<section class="flip {klass}" class:back={face === 'back'} class:fade aria-labelledby="{id}-t">
	<header style="background: {cloth}; color: {onCloth}">
		{#if crest}<div class="crest">{@render crest()}</div>{/if}
		<div class="words">
			<h2 id="{id}-t" class="title">{title}</h2>
			{#if subtitle}<p class="sub">{subtitle}</p>{/if}
		</div>
		<div class="tabs" role="tablist" aria-label="Card face">
			{#each ['front', 'back'] as const as f, i (f)}
				<button
					role="tab"
					id="{id}-{f}-tab"
					aria-controls="{id}-{f}"
					aria-selected={face === f}
					tabindex={face === f ? 0 : -1}
					onclick={() => (face = f)}
					onkeydown={(e) => {
						if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
							// the tabs own the arrows (a page's own arrow keys must not fire)
							e.preventDefault();
							e.stopPropagation();
							face = face === 'front' ? 'back' : 'front';
							const tabs = e.currentTarget.parentElement?.querySelectorAll('button');
							tabs?.[face === 'front' ? 0 : 1].focus();
						}
					}}
				>
					{labels[i]}
				</button>
			{/each}
		</div>
	</header>
	<div class="turn">
		<div class="card">
			<div
				class="face front"
				role="tabpanel"
				id="{id}-front"
				aria-labelledby="{id}-front-tab"
				inert={face !== 'front'}
			>
				{@render front()}
			</div>
			<div
				class="face rear"
				role="tabpanel"
				id="{id}-back"
				aria-labelledby="{id}-back-tab"
				inert={face !== 'back'}
			>
				{@render back()}
			</div>
		</div>
	</div>
	<button
		class="turner"
		onclick={() => (face = face === 'front' ? 'back' : 'front')}
		aria-label="Turn the card to {face === 'front' ? labels[1] : labels[0]}"
	>
		<span aria-hidden="true">⟲</span> Turn to {face === 'front' ? labels[1] : labels[0]}
	</button>
</section>

<style>
	.flip {
		display: flex;
		flex-direction: column;
		/* clip, not hidden: hidden would make the card its own scroller and unstick the header */
		overflow: clip;
		border: 2px solid var(--plate-edge);
		border-radius: 8px;
		background: var(--plate);
		color: var(--on-plate);
		box-shadow: 0 3px 0 rgb(0 0 0 / 0.35);
	}
	/* the title and the Play/Learn tabs stay in view while a long face scrolls under them */
	header {
		position: sticky;
		/* in a sheet it pins over the sheet's top padding (`--sheet-pad`), so nothing shows above */
		top: calc(-1 * var(--sheet-pad, 0px));
		z-index: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		padding: 0.6rem 0.75rem;
		box-shadow: inset 0 -2px 0 rgb(0 0 0 / 0.25);
	}
	.crest {
		flex: none;
	}
	.words {
		min-width: 0;
		flex: 1 1 12rem;
	}
	.title {
		font-family: var(--font-display);
		font-size: 1.45rem;
		font-weight: 600;
		line-height: 1.1;
	}
	.sub {
		font-size: 0.875rem;
		opacity: 0.92;
	}
	.tabs {
		display: flex;
		flex: none;
		margin-left: auto;
		gap: 2px;
		border-radius: 6px;
		background: rgb(0 0 0 / 0.28);
		padding: 3px;
	}
	.tabs button {
		min-height: 2.25rem;
		border-radius: 4px;
		padding: 0 0.85rem;
		font-weight: 650;
		color: inherit;
	}
	.tabs button[aria-selected='true'] {
		background: var(--paper);
		color: var(--on-paper);
	}
	.tabs button:focus-visible,
	.turner:focus-visible {
		outline: 2px solid var(--on-plate-hot);
		outline-offset: 1px;
	}
	.turn {
		perspective: 1600px;
		padding: 0.6rem;
	}
	.card {
		display: grid;
		transform-style: preserve-3d;
		transition: transform 0.55s cubic-bezier(0.3, 0.7, 0.2, 1);
	}
	.face {
		grid-area: 1 / 1;
		min-width: 0;
		backface-visibility: hidden;
		border: 2px solid var(--paper-line);
		border-radius: 5px;
		background: var(--paper);
		color: var(--on-paper);
		padding: 0.75rem 0.85rem;
	}
	.rear {
		transform: rotateY(180deg);
	}
	.back .card {
		transform: rotateY(180deg);
	}
	/* reduced motion: no turn, a cross-fade */
	.fade .card,
	.fade.back .card {
		transform: none;
		transition: none;
	}
	.fade .face {
		backface-visibility: visible;
		transform: none;
		transition: opacity 0.2s;
	}
	.fade .rear,
	.fade.back .front {
		opacity: 0;
		visibility: hidden;
	}
	.fade.back .rear {
		opacity: 1;
		visibility: visible;
	}
	.turner {
		align-self: center;
		margin: 0 0 0.6rem;
		min-height: 2.25rem;
		border-radius: 5px;
		padding: 0 0.9rem;
		color: var(--on-plate-soft);
		font-size: 0.875rem;
		font-weight: 600;
	}
	.turner:hover {
		background: var(--plate-2);
		color: var(--on-plate);
	}
</style>
