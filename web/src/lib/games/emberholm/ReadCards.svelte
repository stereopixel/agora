<!--
	Emberholm & Ashfleet card inspection spotlights, powered by shared `ReadCard`:
	full-art `@2x` `EmberCard` with Play action underneath and zero duplicated text outside the card.
-->
<script lang="ts">
	import {
		DEV_NAMES,
		DEV_TEXT,
		type PublicView
	} from '#lib/engine/emberholm.js';
	import { PROGRESS_NAMES, PROGRESS_TEXT, TRACK_NAMES } from '#lib/engine/ashfleet.js';
	import { artRoot } from '#lib/skins/art.js';
	import ReadCard from '../ReadCard.svelte';
	import EmberCard from './EmberCard.svelte';
	import { paint } from './paint.js';
	import { DEV_ART } from './panel.js';
	import type { Hand } from './hand.svelte.js';
	import type { AshUi } from './ashfleet/controller.svelte.js';
	import { cardWhy } from './ashfleet/reasons.js';
	import { PROGRESS_TRACK } from './ashfleet/tracks.js';

	interface Props {
		pub: PublicView | null | undefined;
		me: number;
		art: string | undefined;
		have: number[];
		busy: boolean;
		myTurn: boolean;
		held: Hand;
		ashUi: AshUi;
	}
	let { pub, me, art, have, busy, myTurn, held, ashUi }: Props = $props();
	const root = $derived(artRoot('emberholm', art));
</script>

{#if held.openDev?.dev}
	{@const d = held.openDev}
	{@const dev = held.openDev.dev}
	<ReadCard
		bind:open={() => held.viewingDev !== null, (v) => (held.viewingDev = v ? held.viewingDev : null)}
		name={DEV_NAMES[dev]}
		why={held.devWhy(d)}
		playable={dev !== 'relic'}
		{busy}
		onplay={() => held.playById(d.card)}
	>
		{#snippet face()}
			<EmberCard
				art={paint.card2x(root, DEV_ART[dev])}
				name={DEV_NAMES[dev]}
				kind={dev === 'relic' ? 'Relic' : 'Development'}
				text={DEV_TEXT[dev]}
				tone="var(--back-a)"
			/>
		{/snippet}
	</ReadCard>
{/if}

{#if pub && ashUi.viewing}
	{@const v = ashUi.viewing}
	{@const t = PROGRESS_TRACK[v.kind]}
	<ReadCard
		bind:open={() => ashUi.viewing !== null, (o) => (ashUi.viewing = o ? ashUi.viewing : null)}
		name={PROGRESS_NAMES[v.kind]}
		why={cardWhy({ pub, me, have, busy, myTurn, moves: ashUi.moves }, v.card, v.kind)}
		{busy}
		onplay={() => ashUi.play(v.card, v.kind)}
	>
		{#snippet face()}
			<EmberCard
				art={paint.card2x(root, v.kind)}
				name={PROGRESS_NAMES[v.kind]}
				kind={TRACK_NAMES[t]}
				text={PROGRESS_TEXT[v.kind]}
				tone="var(--ash-{t})"
			/>
		{/snippet}
	</ReadCard>
{/if}
