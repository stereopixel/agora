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
	let collapsed = $state(window.innerWidth < 640);
	const completed = $derived(goals.filter((g) => g.done).length);
</script>

{#if goals.length}
	<section class="tracker at-{dock}" aria-label="Tutorial goals" data-tut-goals>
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
		top: 11.25rem;
		right: 1.25rem;
		z-index: 44;
		max-width: 15rem;
		overflow: hidden;
		border: 2px solid var(--rule);
		border-radius: 0.6rem;
		background: var(--surface);
		color: var(--ink);
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
	/* under a strip along the board's top edge; on a phone, over the board's foot */
	.at-mid-right {
		top: 15.5rem;
	}
	@media (max-width: 1023px) and (orientation: portrait) {
		.at-mid-right {
			top: auto;
			right: 0.5rem;
			bottom: 41dvh;
		}
	}
	.head {
		display: flex;
		width: 100%;
		min-height: 2.75rem;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.4rem 0.75rem;
		font-size: 0.78rem;
		font-weight: 700;
	}
	.label {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.count {
		padding: 0.08rem 0.45rem;
		border-radius: 999px;
		background: var(--surface-2);
		font-variant-numeric: tabular-nums;
	}
	.list {
		display: grid;
		gap: 0.4rem;
		border-top: 1px solid var(--line);
		padding: 0.5rem 0.75rem 0.65rem;
	}
	li {
		display: flex;
		align-items: baseline;
		gap: 0.45rem;
		font-size: 0.82rem;
		line-height: 1.3;
	}
	li.done {
		color: var(--good);
	}
	.check {
		flex: none;
		font-weight: 800;
	}
	.text {
		flex: 1;
	}
	.detail {
		color: var(--ink-soft);
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
</style>
