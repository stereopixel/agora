<!--
	Compact collapsible Goal Tracker shown during the closing stretch of a tutorial so the learner
	can watch their final scripted plays fulfill the objectives that win the match.
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import type { GoalsDock } from './types.js';

	export interface GoalItem {
		id: string;
		label: string;
		done: boolean;
		detail?: string;
	}

	interface Props {
		goals: GoalItem[];
		dock?: GoalsDock;
	}

	let { goals, dock = 'top-right' }: Props = $props();
	let collapsed = $state(false);
	const completed = $derived(goals.filter((g) => g.done).length);
</script>

{#if goals.length}
	<section class="tracker dock-{dock}" aria-label="Tutorial goals" data-tut-goals>
		<button
			type="button"
			class="head"
			aria-expanded={!collapsed}
			onclick={() => (collapsed = !collapsed)}
		>
			<span class="label">
				<Icon name="trophy" size={14} />
				Goals to win
			</span>
			<span class="count">{completed}/{goals.length}</span>
		</button>
		{#if !collapsed}
			<ul class="list">
				{#each goals as g (g.id)}
					<li class:done={g.done}>
						<span class="check" aria-hidden="true">{g.done ? '✓' : '○'}</span>
						<span class="text">{g.label}</span>
						{#if g.detail}
							<span class="detail">{g.detail}</span>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
{/if}

<style>
	.tracker {
		position: fixed;
		top: 10.5rem;
		right: 0.75rem;
		z-index: 44;
		width: min(17.5rem, calc(100vw - 1.5rem));
		border-radius: 0.85rem;
		border: 1px solid color-mix(in srgb, var(--accent, #f5b942) 40%, var(--plate-edge, #444));
		background: color-mix(in srgb, var(--plate, #1b1d22) 92%, black);
		color: var(--on-plate, #f4f1ea);
		box-shadow: 0 10px 24px rgba(0, 0, 0, 0.35);
		overflow: hidden;
	}
	.tracker.dock-mid-right {
		top: 20rem;
		right: 0.75rem;
		width: min(16.25rem, calc(100vw - 1.5rem));
	}
	.tracker.dock-bottom-right {
		top: auto;
		bottom: 0.75rem;
		right: 0.75rem;
		width: min(16.25rem, calc(100vw - 1.5rem));
	}
	@media (max-width: 639px) {
		.tracker,
		.tracker.dock-mid-right,
		.tracker.dock-bottom-right {
			top: auto;
			bottom: 6.25rem;
			right: 0.5rem;
			width: min(16rem, calc(100vw - 1rem));
		}
	}
	.head {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.55rem 0.75rem;
		border: 0;
		background: transparent;
		color: inherit;
		cursor: pointer;
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.02em;
	}
	.label {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		color: var(--accent, #f5b942);
		text-transform: uppercase;
	}
	.count {
		padding: 0.08rem 0.45rem;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.12);
		font-variant-numeric: tabular-nums;
	}
	.list {
		margin: 0;
		padding: 0 0.75rem 0.65rem;
		list-style: none;
		display: grid;
		gap: 0.4rem;
		border-top: 1px solid rgba(255, 255, 255, 0.08);
		padding-top: 0.5rem;
	}
	li {
		display: flex;
		align-items: baseline;
		gap: 0.45rem;
		font-size: 0.82rem;
		line-height: 1.3;
		opacity: 0.9;
	}
	li.done {
		color: #8ee59b;
		opacity: 1;
	}
	.check {
		font-weight: 800;
		flex: none;
	}
	.text {
		flex: 1;
	}
	.detail {
		font-size: 0.75rem;
		opacity: 0.75;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
</style>
