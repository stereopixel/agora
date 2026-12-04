<!--
	The Ashfleet's approach (A6), sized to be seen: the two strengths that decide the landing (cities
	on the island against active guards) said in words, how many ships are left, and a track of
	steps with the ship sitting on its own. When the fleet would win, the words change and the
	whole track turns to a warning; one ship from landing, it pulses once. Its ⓘ explains the
	landing with this table's numbers. `stacked` puts the words on two lines (a narrow column).
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { AshView } from '#lib/engine/ashfleet.js';
	import Icon from '#lib/design/Icon.svelte';
	import Tip from '#lib/design/Tip.svelte';
	import { SHIP } from '../art.js';
	import { fleetText } from '../explain.js';

	interface Props {
		view: AshView;
		/** The verdict and the ships left on lines of their own (a narrow column). */
		stacked?: boolean;
		/** `lg`: beside the board on wide screens, where there is room. */
		size?: 'md' | 'lg';
		class?: string;
	}
	let { view, stacked = false, size = 'md', class: klass = '' }: Props = $props();
	const losing = $derived(view.fleetStrength > view.island);
	const left = $derived(Math.max(0, view.fleetSteps - view.fleet));
	const near = $derived(left <= 1);
	/** Where the ship sits along the track, 0–100%: on its step, or before the first. */
	const at = $derived(view.fleet <= 0 ? 0 : ((view.fleet - 0.5) / view.fleetSteps) * 100);
	/** How many times the ship has moved while shown: each move leaves a wake. */
	let sailed = $state(0);
	let was: number | null = null;
	$effect(() => {
		const now = view.fleet;
		untrack(() => {
			if (was !== null && now !== was) sailed++;
			was = now;
		});
	});
</script>

<div class="fleet {klass}" class:losing class:near class:stacked class:lg={size === 'lg'}>
	<div
		class="flex flex-col gap-[0.3rem]"
		role="img"
		aria-label="The fleet is {left} {left === 1
			? 'ship'
			: 'ships'} from landing. Fleet {view.fleetStrength}, island {view.island}: {losing
			? 'the fleet would win'
			: 'the island would hold'}."
	>
		<p class="head" aria-hidden="true">
			<span class="verdict">
				{#if losing}Fleet wins <b>{view.fleetStrength}–{view.island}</b>
				{:else}Island holds <b>{view.island}–{view.fleetStrength}</b>{/if}
			</span>
			<span class="left">
				{#if left <= 1}Next ship lands{:else}<b>{left}</b> to landing{/if}
			</span>
		</p>
		<div class="track" aria-hidden="true">
			{#each Array(view.fleetSteps) as _, i (i)}
				<span class="step" class:past={i < view.fleet} class:last={i === view.fleetSteps - 1}
				></span>
			{/each}
			{#if sailed}
				{#key sailed}<span class="wake" style="left: {at}%"></span>{/key}
			{/if}
			<svg class="ship" style="left: {at}%" viewBox="0 0 24 24" aria-hidden="true">
				<path
					d={SHIP}
					fill="var(--surface)"
					stroke="currentColor"
					stroke-width="2"
					stroke-linejoin="round"
					stroke-linecap="round"
				/>
			</svg>
		</div>
	</div>
	<Tip text={fleetText(view)} label="About the fleet" class="info">
		<Icon name="info" size={15} />
	</Tip>
</div>

<style>
	.fleet {
		display: flex;
		min-width: 0;
		flex-direction: column;
		gap: 0.3rem;
		border-radius: 0.75rem;
		background: var(--surface);
		padding: 0.35rem 0.7rem 0.45rem;
		color: var(--ink);
		box-shadow: 0 0 0 1px var(--line);
	}
	.fleet.losing {
		background: color-mix(in oklab, var(--ash-danger) 14%, var(--surface));
		color: var(--ash-danger);
		box-shadow: 0 0 0 1.5px var(--ash-danger);
	}
	.near {
		animation: pulse 0.9s ease-out 2;
	}
	@keyframes pulse {
		50% {
			box-shadow:
				0 0 0 1.5px var(--ash-danger),
				0 0 0 6px color-mix(in oklab, var(--ash-danger) 25%, transparent);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.near {
			animation: none;
		}
	}
	.fleet {
		position: relative;
	}
	:global(.fleet .info) {
		position: absolute;
		top: 0.2rem;
		right: 0.25rem;
		color: var(--ink-soft);
	}
	.stacked .head {
		flex-direction: column;
		align-items: flex-start;
		gap: 0;
	}
	.head {
		padding-right: 1.1rem;
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.8rem;
		line-height: 1.1rem;
		white-space: nowrap;
	}
	.head b {
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.left {
		color: var(--ink-soft);
		font-size: 0.75rem;
	}
	.losing .left,
	.near .left {
		color: inherit;
		font-weight: 600;
	}
	.track {
		position: relative;
		display: grid;
		grid-auto-columns: 1fr;
		grid-auto-flow: column;
		gap: 0.2rem;
		height: 1.1rem;
		align-items: center;
	}
	.step {
		height: 0.55rem;
		border-radius: 0.2rem;
		box-shadow: inset 0 0 0 1.5px var(--line-strong);
	}
	.step.past {
		background: currentColor;
		box-shadow: none;
	}
	.step.last {
		height: 0.8rem;
		box-shadow: inset 0 0 0 1.5px currentColor;
		background: repeating-linear-gradient(
			-45deg,
			transparent 0 2px,
			color-mix(in oklab, currentColor 35%, transparent) 2px 4px
		);
	}
	.ship {
		position: absolute;
		top: 50%;
		width: 1.25rem;
		height: 1.25rem;
		transform: translate(-50%, -50%);
		transition: left 1.2s cubic-bezier(0.45, 0, 0.2, 1);
	}
	/* rings on the water where the ship comes to rest */
	.wake {
		position: absolute;
		top: 50%;
		width: 1.8rem;
		height: 1.8rem;
		translate: -50% -50%;
		border: 2px solid currentColor;
		border-radius: 999px;
		opacity: 0;
		pointer-events: none;
		animation: wake 1s ease-out 1.1s 2;
	}
	@keyframes wake {
		0% {
			opacity: 0.8;
			scale: 0.4;
		}
		100% {
			opacity: 0;
			scale: 1.6;
		}
	}
	.lg {
		gap: 0.5rem;
		border-radius: 1rem;
		padding: 0.7rem 0.9rem 0.8rem;
	}
	.lg .head {
		gap: 0.15rem;
		font-size: 1rem;
		line-height: 1.35rem;
	}
	.lg .head b {
		font-size: 1.15rem;
	}
	.lg .left {
		font-size: 0.85rem;
	}
	.lg .track {
		gap: 0.3rem;
		height: 1.9rem;
	}
	.lg .step {
		height: 0.8rem;
		border-radius: 0.25rem;
	}
	.lg .step.last {
		height: 1.1rem;
	}
	.lg .ship {
		width: 1.8rem;
		height: 1.8rem;
	}
	@media (prefers-reduced-motion: reduce) {
		.ship {
			transition: none;
		}
		.wake {
			display: none;
		}
	}
</style>
