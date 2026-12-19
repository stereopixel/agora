<!--
	A Driftwake card face (M16 Option A — Full-Art Cinema, powered by shared `ArtCard`):
	full-bleed 2:3 painted artwork, floating glyph & Credits medallions, and centered large
	typography over a smooth dark gradient scrim. `face` null shows the painted card back.
-->
<script lang="ts">
	import ArtCard from '#lib/design/ArtCard.svelte';
	import Glyph from './Glyph.svelte';
	import { KIND_NAME, KIND_TEXT, crewOf, faceColor, kindOf, reqOfKind } from './data.js';
	import { paint } from './paint.js';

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
	const art = $derived(paint.face(face));
</script>

{#if face === null}
	<ArtCard back={paint.cardBack()} tone="var(--dw-prestige)" />
{:else if small}
	<div
		class="paper-sm flex h-8 min-w-0 items-center gap-1.5 rounded-md px-1.5 text-xs font-semibold"
		style:--tone={color}
	>
		<img src={art} alt="" class="thumb size-5 shrink-0 rounded-sm object-cover object-top" />
		<span class="tone shrink-0"><Glyph name={glyph} size={14} /></span>
		<span class="truncate">{name}</span>
	</div>
{:else}
	<div class="paper w-full" style:--tone={color}>
		<ArtCard
			{art}
			artPos="50% 22%"
			tone={color}
			scrim="9 14 24"
			label={crew ? `${crew.name}, crew: ${crew.text}` : `${name}: ${kind ? KIND_TEXT[kind] : ''}`}
		>
			{#snippet topLeft()}
				<span class="badge-glyph" aria-hidden="true">
					<Glyph name={glyph} size={14} />
				</span>
			{/snippet}
			{#snippet topRight()}
				{#if crew}
					<span class="cost num">
						<img src={paint.credits()} alt="" class="cost-coin" />{crew.cost}
					</span>
				{/if}
			{/snippet}
			{#snippet footer()}
				<p class="name">{name}</p>
				{#if crew}
					<p class="role">{crew.role}</p>
					<p class="text">{crew.text}</p>
				{:else if kind}
					<p class="text">{KIND_TEXT[kind]}</p>
				{/if}
			{/snippet}
		</ArtCard>
	</div>
{/if}

<style>
	.badge-glyph {
		display: grid;
		place-items: center;
		width: clamp(1.25rem, 15cqw, 2.5rem);
		height: clamp(1.25rem, 15cqw, 2.5rem);
		border-radius: clamp(0.38rem, 4cqw, 0.65rem);
		background: var(--tone);
		color: var(--dw-band-ink);
		box-shadow:
			0 2px 6px rgb(0 0 0 / 0.6),
			inset 0 1px 0 rgb(255 255 255 / 0.3);
	}
	.badge-glyph :global(svg) {
		width: clamp(12px, 9.5cqw, 22px);
		height: clamp(12px, 9.5cqw, 22px);
	}
	.cost {
		min-width: clamp(1.25rem, 16cqw, 2.6rem);
		height: clamp(1.25rem, 15cqw, 2.35rem);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: clamp(0.16rem, 1.6cqw, 0.32rem);
		padding: 0 clamp(0.32rem, 3.2cqw, 0.65rem);
		border-radius: 999px;
		font-size: clamp(0.72rem, 10cqw, 1.25rem);
		font-weight: 800;
		background: rgb(12 18 30 / 0.92);
		color: var(--dw-band-ink);
		border: 1.5px solid var(--dw-prestige);
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.65);
	}
	.cost-coin {
		width: clamp(0.75rem, 9cqw, 1.3rem);
		height: clamp(0.75rem, 9cqw, 1.3rem);
		object-fit: contain;
	}
	.name {
		margin: 0;
		width: 100%;
		font-size: clamp(0.68rem, 11cqw, 1.5rem);
		font-weight: 800;
		line-height: 1.1;
		color: var(--dw-band-ink);
		text-shadow: 0 1px 4px rgb(0 0 0 / 0.95);
		text-wrap: balance;
	}
	.role {
		margin: 0;
		width: 100%;
		font-size: clamp(0.52rem, 6.8cqw, 0.92rem);
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		line-height: 1.12;
		color: color-mix(in srgb, var(--tone) 52%, var(--dw-band-ink));
	}
	.text {
		margin: 0.1rem 0 0;
		width: 100%;
		font-size: clamp(0.5rem, 7.1cqw, 1.02rem);
		line-height: 1.18;
		color: rgb(238 242 248 / 0.94);
	}
	@container (max-width: 135px) {
		.role {
			display: none;
		}
	}
	@container (max-width: 70px) {
		.text {
			display: none;
		}
		.name {
			font-size: clamp(0.62rem, 16cqw, 0.82rem);
		}
		.badge-glyph {
			width: 1.1rem;
			height: 1.1rem;
		}
		.cost {
			height: 1.1rem;
			min-width: 1.1rem;
			padding: 0 0.24rem;
		}
	}
	.paper-sm {
		background: var(--dw-panel);
		color: var(--dw-band-ink);
		border: 1px solid color-mix(in srgb, var(--tone) 55%, var(--dw-line));
		border-left: 3.5px solid var(--tone);
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.35);
	}
	.thumb {
		border: 1px solid color-mix(in srgb, var(--tone) 55%, transparent);
	}
	.tone {
		color: color-mix(in srgb, var(--tone) 82%, var(--dw-band-ink));
	}
</style>
