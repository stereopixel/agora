<!-- What is asked over the board: what you keep of your first cards, how a bird is paid for when there
     is more than one way, or one of a few cards to take. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { PrivateView, PublicView } from '#lib/engine/hedgerow.js';
	import Choose from './Choose.svelte';
	import type { Moves } from './moves.svelte.js';
	import PayPanel from './PayPanel.svelte';
	import Setup from './Setup.svelte';

	interface Props {
		moves: Moves;
		pub: PublicView;
		priv: PrivateView | null;
		wide: boolean;
		/** Still choosing what to keep. */
		settling: boolean;
		food: Snippet;
		goals: Snippet;
	}
	let { moves, pub, priv, wide, settling, food, goals }: Props = $props();
</script>

{#if settling}
	<Setup {moves} studies={priv?.offered ?? []} {wide} foods={food} surveys={goals} />
{:else if moves.habitat && moves.picked !== null && moves.ways.length > 1}
	<PayPanel
		id={moves.picked}
		ways={moves.ways}
		way={moves.way}
		eggs={moves.eggs.length}
		onway={(i) => (moves.way = i)}
	/>
{:else if moves.mine && (moves.step?.type === 'study' || moves.step?.type === 'deal')}
	<Choose
		birds={moves.step.type === 'deal' ? (pub.table ?? []) : []}
		studies={moves.step.type === 'study' ? (priv?.offered ?? []) : []}
		lit={moves.marks.choose}
		onpick={(card) => moves.send({ type: 'choose', card })}
	/>
{/if}
