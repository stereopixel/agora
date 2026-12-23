<!--
	Emberholm & Ashfleet card inspection spotlights, powered by shared `ReadCard`:
	the card itself, large, with everything it does on it (`CardFace`), and only Play outside.
-->
<script lang="ts">
	import { DEV_NAMES, type PublicView } from '#lib/engine/emberholm.js';
	import { PROGRESS_NAMES } from '#lib/engine/ashfleet.js';
	import ReadCard from '../ReadCard.svelte';
	import CardFace from './CardFace.svelte';
	import type { Hand } from './hand.svelte.js';
	import type { AshUi } from './ashfleet/controller.svelte.js';
	import { cardWhy } from './ashfleet/reasons.js';

	interface Props {
		pub: PublicView | null | undefined;
		me: number;
		have: number[];
		busy: boolean;
		myTurn: boolean;
		held: Hand;
		ashUi: AshUi;
	}
	let { pub, me, have, busy, myTurn, held, ashUi }: Props = $props();
</script>

{#if held.openDev?.dev}
	{@const d = held.openDev}
	{@const dev = held.openDev.dev}
	<ReadCard
		bind:open={
			() => held.viewingDev !== null, (v) => (held.viewingDev = v ? held.viewingDev : null)
		}
		name={DEV_NAMES[dev]}
		why={held.devWhy(d)}
		playable={dev !== 'relic'}
		{busy}
		onplay={() => held.playById(d.card)}
	>
		{#snippet face()}
			<CardFace {dev} />
		{/snippet}
	</ReadCard>
{/if}

{#if pub && ashUi.viewing}
	{@const v = ashUi.viewing}
	<ReadCard
		bind:open={() => ashUi.viewing !== null, (o) => (ashUi.viewing = o ? ashUi.viewing : null)}
		name={PROGRESS_NAMES[v.kind]}
		why={cardWhy({ pub, me, have, busy, myTurn, moves: ashUi.moves }, v.card, v.kind)}
		{busy}
		onplay={() => ashUi.play(v.card, v.kind)}
	>
		{#snippet face()}
			<CardFace progress={v.kind} />
		{/snippet}
	</ReadCard>
{/if}
