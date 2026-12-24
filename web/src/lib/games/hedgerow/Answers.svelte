<!-- The bar's answers to what is being asked: only what cannot be tapped where it lives. -->
<script lang="ts">
	import PromptAction from '#lib/design/PromptAction.svelte';
	import type { Moves } from './moves.svelte.js';
	import { foodsOf, bird } from './data.js';
	import { noWord } from './words.js';

	interface Props {
		moves: Moves;
		who: (seat: number) => string;
	}
	let { moves, who }: Props = $props();
	const step = $derived(moves.step);
	const starts = $derived(moves.legal.flatMap((a) => (a.type === 'first' ? [a.seat] : [])));
</script>

{#if moves.keeping}
	<PromptAction label="Keep these" disabled={!moves.keepReady} tut="keep-go" onclick={moves.keep} />
{:else if moves.choosing}
	<PromptAction label="Back" quiet onclick={() => moves.reset()} />
{:else if moves.card !== null}
	<PromptAction label="Back" quiet onclick={() => moves.reset()} />
	{#if moves.habitat && moves.picked !== null}
		<PromptAction label="Play the {bird(moves.picked).name}" tut="play" onclick={moves.playIt} />
	{/if}
{:else if moves.either}
	{#each foodsOf('either') as f (f)}
		<PromptAction label="As a {f}" tut="as:{f}" onclick={() => moves.take('either', f)} />
	{/each}
{:else if step?.type === 'lay' && moves.laid.length}
	<PromptAction label="Undo" quiet onclick={moves.unlay} />
	<PromptAction
		label="Lay {moves.toLay === 1 ? 'the egg' : `${moves.toLay} eggs`}"
		disabled={moves.laid.length < moves.toLay}
		tut="lay"
		onclick={moves.layAll}
	/>
{:else if step?.type === 'drop'}
	<PromptAction
		label="Discard {step.count === 1 ? 'it' : 'them'}"
		disabled={moves.dropped.length < step.count}
		tut="drop"
		onclick={() => moves.send({ type: 'drop', cards: moves.dropped })}
	/>
{:else if starts.length}
	{#each starts as s (s)}
		<PromptAction label={who(s)} onclick={() => moves.send({ type: 'first', seat: s })} />
	{/each}
	<PromptAction label="No" quiet onclick={() => moves.say('skip')} />
{:else}
	{#if moves.canSkip}
		<PromptAction label={noWord(step)} quiet tut="skip" onclick={() => moves.say('skip')} />
	{/if}
	{#if moves.canReroll}
		<PromptAction label="Roll all five" tut="reroll" onclick={() => moves.say('reroll')} />
	{/if}
	{#if moves.can('yes')}
		<PromptAction label="Use it" tut="yes" onclick={() => moves.say('yes')} />
	{/if}
{/if}
