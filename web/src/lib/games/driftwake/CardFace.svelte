<!--
	A Driftwake action or crew card on the shared `GameCard`. `picture` is the painting alone, where
	its name stands beside it; `brief` its painting and name, for a card already played.
-->
<script lang="ts">
	import GameCard from '#lib/design/GameCard.svelte';
	import { useArt } from '#lib/skins/art.js';
	import Glyph from './Glyph.svelte';
	import { KIND_TEXT, crewOf, faceColor, faceName, kindOf, reqOfKind } from './data.js';
	import { paint } from './paint.js';

	interface Props {
		/** Null: face down. */
		face: number | null;
		/** What it costs: Credits, or Prestige for a hired crew card. */
		price?: { credits?: number; prestige?: number } | null;
		/** How many of it there are. */
		n?: number;
		picture?: boolean;
		brief?: boolean;
		on?: boolean;
		lit?: boolean;
		dim?: boolean;
		onclick?: () => void;
	}
	let {
		face,
		price = null,
		n = 1,
		picture = false,
		brief = false,
		on = false,
		lit = false,
		dim = false,
		onclick
	}: Props = $props();
	const art = useArt('driftwake');
	const kind = $derived(face === null ? null : kindOf(face));
	const crew = $derived(face === null ? null : crewOf(face));
	const glyph = $derived(kind ? (reqOfKind(kind) ?? 'miss') : 'crew');
	const full = $derived(!picture && !brief);
</script>

{#snippet lead()}<Glyph name={glyph} size={16} />{/snippet}
{#snippet cost()}
	{#if price}
		<img src={price.prestige ? paint.prestige(art()) : paint.credits(art())} alt="" />
		{price.prestige || price.credits}
	{:else}×{n}{/if}
{/snippet}

<GameCard
	fill
	art={face === null ? null : paint.face(face, art())}
	back={face === null ? paint.cardBack(art()) : null}
	name={face === null || picture ? '' : faceName(face)}
	{lead}
	cost={price || n > 1 ? cost : undefined}
	kind={full ? (kind ? 'Action card' : 'Crew') : ''}
	text={full ? (kind ? KIND_TEXT[kind] : (crew?.text ?? '')) : ''}
	tone={face === null ? undefined : faceColor(face)}
	many={n > 1}
	label={face === null ? 'Face down' : `${faceName(face)}${n > 1 ? `, ${n} of them` : ''}`}
	{on}
	{lit}
	{dim}
	{onclick}
/>
