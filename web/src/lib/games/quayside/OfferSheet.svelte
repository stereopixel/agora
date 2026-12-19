<!--
	Making an offer on a phone or tablet: the offer form in a side sheet.
-->
<script lang="ts">
	import Sheet from '#lib/design/Sheet.svelte';
	import type { PublicView } from '#lib/engine/quayside.js';
	import OfferForm, { draftReady, type Draft } from './OfferForm.svelte';

	interface Props {
		open: boolean;
		draft: Draft;
		pub: PublicView;
		me: number;
		name: (seat: number) => string;
		onsend: (d: Draft) => void;
	}
	let { open = $bindable(), draft = $bindable(), pub, me, name, onsend }: Props = $props();
	const ready = $derived(draftReady(draft, pub.money[me]));
</script>

<Sheet bind:open title="Make an offer" variant="side">
	<OfferForm bind:draft {pub} {me} {name} {onsend} />

	{#snippet footer()}
		<button
			class="btn-primary w-full"
			data-tut="offer-send"
			disabled={!ready}
			onclick={() => onsend(draft)}
		>
			{draft.to === null ? 'Send offer to anyone' : `Send offer to ${name(draft.to)}`}
		</button>
	{/snippet}
</Sheet>
