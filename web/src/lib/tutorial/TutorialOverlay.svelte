<!--
	Shared overlay layer rendered above any game's `<Table>` during a tutorial:
	Spotlight cutout + fixed top-left CoachCard + GoalTracker (below rival) + TutorialComplete wrap-up.
-->
<script lang="ts">
	import CoachCard from './CoachCard.svelte';
	import GoalTracker from './GoalTracker.svelte';
	import Spotlight from './Spotlight.svelte';
	import TutorialComplete from './TutorialComplete.svelte';
	import type { TutorialSession } from './session.svelte.js';
	import type { TutorialMeta } from './types.js';

	interface Props {
		session: TutorialSession<any, any, any, any>;
		gameName: string;
		nextTutorial?: TutorialMeta | null;
		hasMultiple?: boolean;
	}

	let { session, gameName, nextTutorial = null, hasMultiple = false }: Props = $props();
	let inspectingBoard = $state(false);

	const step = $derived(session.step);
	const total = $derived(session.def.steps.length);
	const showComplete = $derived(session.finished && !step);
	const coachDock = $derived(session.def.dock?.coach ?? 'top-left');
	const goalsDock = $derived(session.def.dock?.goals ?? 'top-right');
</script>

{#if step}
	<Spotlight target={session.target} dim={step.kind === 'explain'} />
	<CoachCard
		step={Math.min(session.stepIndex + 1, total)}
		{total}
		kind={step.kind}
		title={step.title}
		body={step.body}
		badge={step.badge}
		nextLabel={step.nextLabel}
		dock={coachDock}
		canBack={session.canBack}
		onNext={() => session.next()}
		onBack={() => session.back()}
	/>
{/if}

{#if session.goalsVisible && (!showComplete || inspectingBoard)}
	<GoalTracker goals={session.goals} dock={goalsDock} />
{/if}

{#if showComplete && !inspectingBoard}
	<TutorialComplete
		gameId={session.def.game}
		{gameName}
		learned={session.def.learned}
		goals={session.goals}
		{nextTutorial}
		{hasMultiple}
		onInspectBoard={() => (inspectingBoard = true)}
	/>
{:else if showComplete && inspectingBoard}
	<div class="inspect-bar dock-{coachDock}">
		<button type="button" class="btn-accent" onclick={() => (inspectingBoard = false)}>
			Back to summary
		</button>
	</div>
{/if}

<style>
	.inspect-bar {
		position: fixed;
		top: 10.5rem;
		left: 0.75rem;
		z-index: 45;
	}
	.inspect-bar.dock-bottom-left {
		top: auto;
		bottom: 0.75rem;
		left: 0.75rem;
	}
	.inspect-bar.dock-bottom-right {
		top: auto;
		left: auto;
		bottom: calc(var(--table-bar-h, 0px) + 0.75rem);
		right: 0.75rem;
	}
</style>
