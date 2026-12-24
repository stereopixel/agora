<!--
	The table's middle: one scene at a time, large enough to read. It follows the turn; the tabs look
	at another scene until the turn moves on.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { PublicView } from '#lib/engine/driftwake.js';
	import { useArt } from '#lib/skins/art.js';
	import { paint } from '../paint.js';
	import { currentContract } from '../plan.js';
	import type { Planner } from '../turn/planner.svelte.js';
	import Armory from './Armory.svelte';
	import Contracts from './Contracts.svelte';
	import Mission from './Mission.svelte';
	import { placeFor, tabs, type Place } from './place.js';
	import Question from './Question.svelte';
	import type { Seat } from './seat.js';
	import Terms from './Terms.svelte';

	interface Props {
		pub: PublicView;
		me: number;
		plan: Planner;
		busy: boolean;
		wide: boolean;
		seat: (s: number) => Seat;
		onpiles: () => void;
		/** Where a tutorial step points: the scene it is on is shown. */
		at?: Place | null;
		/** How the contract ended, while that is told. */
		result?: { success: boolean } | null;
		top: number;
		bottom: number;
	}
	let {
		pub,
		me,
		plan,
		busy,
		wide,
		seat,
		onpiles,
		at = null,
		result = null,
		top,
		bottom
	}: Props = $props();
	const art = useArt('driftwake');
	const auto = $derived(placeFor(pub));
	let looking = $state<Place | null>(null);
	const key = $derived(`${pub.turn}:${auto}`);
	$effect(() => {
		void key;
		untrack(() => (looking = null));
	});
	const contract = $derived(currentContract(pub));
	const place = $derived.by((): Place => {
		const want = at ?? looking ?? auto;
		return want === 'mission' && contract === null ? auto : want;
	});
	const ending = $derived(!!result);
	let scene = $state<HTMLElement>();
	$effect(() => {
		// back to the top for a new scene, and for the contract as it pays
		void place;
		void ending;
		scene?.scrollTo(0, 0);
	});
</script>

<div class="space" data-fits style:top="{top}px" style:bottom="{bottom}px">
	<div class="tabs" role="tablist" aria-label="The table">
		{#each tabs(pub) as t (t.id)}
			<button
				type="button"
				role="tab"
				aria-selected={place === t.id}
				data-place={t.id}
				disabled={t.off}
				onclick={() => (looking = t.id)}
			>
				{t.label}{#if t.n}<span class="num">{t.n}</span>{/if}
			</button>
		{/each}
		<button type="button" class="more" aria-label="Card piles" onclick={onpiles}>
			<img src={paint.cardBack(art())} alt="" />{#if wide}Card piles{/if}
		</button>
	</div>
	<div class="scene">
		<div class="scroll" bind:this={scene}>
			{#if place === 'contracts'}
				<Contracts {pub} {plan} />
			{:else if place === 'armory'}
				<Armory {pub} {me} {plan} />
			{:else if pub.run}
				<Mission {pub} {me} {plan} {seat} {result} />
			{:else if contract !== null}
				<Terms {pub} {me} {contract} {plan} {busy} {wide} {seat} />
			{/if}
		</div>
		{#if plan.shown}
			<Question
				q={plan.shown}
				{busy}
				beside={place === 'mission' && !!pub.run}
				picked={plan.draft?.action ?? null}
				onpick={(a) => plan.press(a)}
			/>
		{/if}
	</div>
</div>

<style>
	.space {
		position: absolute;
		right: 0;
		left: 0;
		display: flex;
		flex-direction: column;
		color: var(--dw-band-ink);
	}
	.tabs {
		display: flex;
		flex: none;
		align-items: center;
		gap: 0.4rem;
		padding: 0.6rem 0.6rem 0;
	}
	.tabs button {
		display: flex;
		min-height: 2.4rem;
		align-items: center;
		gap: 0.4rem;
		border: 2px solid var(--dw-line);
		border-radius: 0.5rem;
		background: var(--dw-space);
		padding: 0 0.8rem;
		font-weight: 700;
		font-size: 0.9rem;
	}
	.tabs button:not(:disabled):hover {
		border-color: var(--dw-band-ink);
	}
	.tabs [aria-selected='true'] {
		border-color: var(--dw-band-ink);
		background: var(--dw-band-ink);
		color: var(--dw-space);
	}
	.tabs :disabled {
		opacity: 0.45;
	}
	.tabs .num {
		font-size: 0.8rem;
	}
	.more {
		margin-left: auto;
	}
	.more img {
		width: 1.1rem;
	}
	.scene {
		position: relative;
		min-height: 0;
		flex: 1;
		container: scene / inline-size;
	}
	.scroll {
		height: 100%;
		overflow-y: auto;
		padding: 0.6rem;
	}
	@media (max-width: 1023px) {
		.tabs button {
			min-width: 2.75rem;
			min-height: 2.75rem;
			justify-content: center;
			padding: 0 0.65rem;
		}
	}
</style>
