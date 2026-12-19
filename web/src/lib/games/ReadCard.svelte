<!--
	One of your cards, opened (any game's: a development card, a progress card): drawn large with what it does and when it can be played, and a Play
	button (disabled with the reason when it can't be played now). Tapping a card in your hand opens
	this instead of playing it, so nobody plays a card they can't read. Development cards and
	Ashfleet's progress cards both use it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Sheet from '#lib/design/Sheet.svelte';

	interface Props {
		open: boolean;
		name: string;
		/** What it does. */
		text: string;
		/** When it can be played. */
		when: string;
		/** A stroked glyph on a 24-unit grid. */
		icon?: string;
		/** The card's painted picture, drawn large in place of the glyph (the name stays HTML). */
		img?: string;
		/** The game's own card face, drawn large in place of the flat card (name and kind with it). */
		face?: Snippet;
		/** The card's colour (a CSS value). */
		color: string;
		/** Its kind, under the name ("Development card", "Science card"). */
		kind: string;
		/** Why it can't be played now (null: it can). */
		why: string | null;
		/** The button's verb ("Craft" where playing the card means making it). */
		verb?: string;
		/** While it can't be played, say why in a box and offer no button at all. */
		hideBlocked?: boolean;
		/** False for a card that's never played (a relic). */
		playable?: boolean;
		busy?: boolean;
		onplay: () => void;
	}
	let {
		open = $bindable(),
		name,
		text,
		when,
		icon,
		img,
		face,
		color,
		kind,
		why,
		verb = 'Play',
		hideBlocked = false,
		playable = true,
		busy = false,
		onplay
	}: Props = $props();
</script>

<!-- a card that is never played (it just counts) needs no footer: the sheet's × closes it -->
{#snippet actions()}
	{@const blocked = hideBlocked && !!why}
	<div class="flex flex-wrap items-center justify-end gap-3">
		{#if blocked}
			<p class="mr-auto min-w-0 flex-1 rounded-lg bg-sunken px-3 py-2 text-sm" role="status">
				<b>Can’t {verb.toLowerCase()} it now.</b>
				{why}.
			</p>
		{:else if why}
			<p class="mr-auto text-sm text-ink-soft" role="status">{why}</p>
		{/if}
		<button class="btn-ghost h-11 px-4" onclick={() => (open = false)}>Close</button>
		{#if !blocked}
			<button
				class="btn-primary h-11 px-6"
				data-tut="play-card"
				disabled={!!why || busy}
				onclick={() => {
					// play first: closing can unmount the caller's block (and what it read the card from)
					onplay();
					open = false;
				}}
			>
				{verb}
				{name}
			</button>
		{/if}
	</div>
{/snippet}

<Sheet bind:open title={name} class="card-detail" footer={playable ? actions : undefined}>
	<div class="flex flex-col items-center gap-4 pb-1">
		{#if face}
			<div class="face">{@render face()}</div>
			<p class="text-xs font-semibold tracking-wide text-ink-soft uppercase">{kind}</p>
		{:else}
			<div class="card" class:painted={!!img} style="--c: {color}">
				{#if img}<img class="art" src={img} alt="" draggable="false" />{/if}
				<span class="kind">{kind}</span>
				{#if img}
					<span class="grow"></span>
				{:else if icon}
					<svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
				{/if}
				<span class="name">{name}</span>
			</div>
		{/if}
		<p class="max-w-[24rem] text-center text-base leading-relaxed">{text}</p>
		<p class="max-w-[24rem] text-center text-sm text-ink-soft">{when}</p>
	</div>
</Sheet>

<style>
	.face {
		width: 12.5rem;
		filter: drop-shadow(0 8px 16px rgb(0 0 0 / 0.4));
	}
	.card {
		display: flex;
		width: 9.5rem;
		aspect-ratio: 5 / 7;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		border-radius: 0.9rem;
		background: linear-gradient(160deg, var(--c), color-mix(in oklab, var(--c) 70%, black));
		padding: 0.7rem 0.6rem 0.8rem;
		color: white;
		box-shadow:
			inset 0 0 0 3px rgb(255 255 255 / 0.25),
			var(--shadow-float);
		text-align: center;
	}
	/* a painted card: the picture fills it, the kind and name sit on bands over it */
	.card.painted {
		position: relative;
		width: 11rem;
		overflow: hidden;
		padding: 0;
	}
	.card .art {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.painted .kind,
	.painted .name {
		position: relative;
		align-self: stretch;
		background: color-mix(in oklab, var(--c) 82%, transparent);
		padding: 0.3rem 0.5rem;
	}
	.kind {
		font-size: 0.65rem;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		opacity: 0.85;
	}
	.card svg {
		width: 3.75rem;
		height: 3.75rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.name {
		font-size: 1rem;
		font-weight: 750;
		line-height: 1.15;
	}
	@media (prefers-reduced-motion: no-preference) {
		.card {
			animation: deal 0.35s cubic-bezier(0.3, 1.4, 0.5, 1) both;
		}
	}
	@keyframes deal {
		from {
			opacity: 0;
			transform: translateY(1rem) rotate(-4deg) scale(0.9);
		}
	}
</style>
