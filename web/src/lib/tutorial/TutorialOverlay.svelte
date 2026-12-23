<!--
	Shared overlay layer rendered above any game's `<Table>` during a tutorial:
	the card beside each step's target (`Anchored`), the goals, and the wrap-up (`TutorialComplete`).
-->
<script lang="ts">
	import Anchored from './Anchored.svelte';
	import GoalTracker from './GoalTracker.svelte';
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
	const showComplete = $derived(session.finished && !step);
	const goalsDock = $derived(session.def.goalsDock ?? 'top-right');
</script>

{#if step}<Anchored {session} />{/if}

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
		whole={session.snap?.stage.kind === 'done'}
		onInspectBoard={() => (inspectingBoard = true)}
	/>
{:else if showComplete && inspectingBoard}
	<div class="inspect-bar">
		<button type="button" class="btn-accent" onclick={() => (inspectingBoard = false)}>
			Back to summary
		</button>
	</div>
{/if}

<style>
	.inspect-bar {
		position: fixed;
		right: 0.75rem;
		bottom: calc(var(--table-bar-h, 0px) + 0.75rem);
		z-index: 45;
	}
</style>
