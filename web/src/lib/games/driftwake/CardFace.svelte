<!--
	A Driftwake card face: an action card (its requirement's colour, glyph and what it does) or a
	crew card (its maker's colour, name, role and ability). `face` null shows the back. Sized by
	its container (the hand gives each card its width); one height per row so a hand never jumps.
-->
<script lang="ts">
	import Glyph from './Glyph.svelte';
	import {
		KIND_NAME,
		KIND_TEXT,
		MAKER_NAME,
		crewOf,
		faceColor,
		kindOf,
		reqOfKind
	} from './data.js';

	interface Props {
		face: number | null;
		/** One line: the play area, the discard pile, a chooser. */
		small?: boolean;
	}
	let { face, small = false }: Props = $props();
	const kind = $derived(face === null ? null : kindOf(face));
	const crew = $derived(face === null ? null : crewOf(face));
	const glyph = $derived(kind ? (reqOfKind(kind) ?? 'miss') : 'crew');
	const name = $derived(kind ? KIND_NAME[kind] : (crew?.name ?? ''));
	const color = $derived(face === null ? '' : faceColor(face));
</script>

{#if face === null}
	<div class="back size-full rounded-lg" aria-hidden="true"></div>
{:else if small}
	<div
		class="paper flex h-8 min-w-0 items-center gap-1.5 rounded-md px-1.5 text-xs font-semibold"
		style:--tone={color}
	>
		<span class="tone"><Glyph name={glyph} size={16} /></span>
		<span class="truncate">{name}</span>
	</div>
{:else}
	<div class="sizer size-full">
		<div
			class="paper flex aspect-[5/7] size-full flex-col overflow-hidden rounded-lg"
			style:--tone={color}
			aria-label={crew
				? `${crew.name}, crew: ${crew.text}`
				: `${name}: ${kind ? KIND_TEXT[kind] : ''}`}
		>
			<div class="band flex h-[20%] items-center justify-between px-[7%]">
				<Glyph name={glyph} size={18} />
				{#if crew}<span class="cost tabular-nums">{crew.cost}</span>{/if}
			</div>
			<p class="name px-[7%] pt-[7%] leading-tight font-semibold">{name}</p>
			{#if crew}
				<p class="role px-[7%]">{crew.role}</p>
				<p class="text mt-auto px-[7%] pb-[7%]">{crew.text}</p>
			{:else if kind}
				<p class="text mt-auto px-[7%] pb-[7%]">{KIND_TEXT[kind]}</p>
			{/if}
		</div>
	</div>
{/if}

<style>
	.paper {
		background: var(--dw-card);
		color: var(--dw-card-ink);
		box-shadow: var(--shadow-card, 0 1px 2px rgb(0 0 0 / 0.3));
		border-left: 4px solid var(--tone);
	}
	.tone {
		color: var(--tone);
	}
	.band {
		background: var(--tone);
		color: var(--dw-band-ink);
	}
	/* On a light pill: maker colours are too varied for one text colour on them. */
	.cost {
		font-size: clamp(0.6rem, 14cqw, 0.85rem);
		font-weight: 700;
		background: var(--dw-card);
		color: var(--dw-card-ink);
		border-radius: 999px;
		padding: 0 0.4em;
	}
	.sizer {
		container-type: inline-size;
	}
	/* A narrow card (a full hand on a phone) keeps its glyph and name, big enough to read. */
	@container (max-width: 84px) {
		.text,
		.role {
			display: none;
		}
		.name {
			font-size: clamp(0.62rem, 19cqw, 0.85rem);
		}
	}
	.name {
		font-size: clamp(0.6rem, 15cqw, 0.9rem);
		word-break: keep-all;
	}
	.role {
		font-size: clamp(0.5rem, 10cqw, 0.66rem);
		color: color-mix(in srgb, var(--dw-card-ink) 65%, transparent);
	}
	.text {
		font-size: clamp(0.5rem, 10.5cqw, 0.7rem);
		line-height: 1.2;
		color: color-mix(in srgb, var(--dw-card-ink) 80%, transparent);
		display: -webkit-box;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		flex-shrink: 0;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.back {
		background: repeating-linear-gradient(
			135deg,
			var(--back-a, var(--dw-space-2)) 0 6px,
			var(--back-b, var(--dw-panel)) 6px 12px
		);
		border: 2px solid var(--dw-card);
	}
</style>
