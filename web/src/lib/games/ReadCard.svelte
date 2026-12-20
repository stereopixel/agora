<!--
	One of your cards, opened (any game's: a development card, a progress card): a frameless
	transparent overlay centered on the crisp, full-text painted card itself, with the Play button
	as the secondary highlight underneath. When a game supplies its own `face` (which already
	carries the title, kind, and full effect text), no text is duplicated outside the card.
	Clicking outside, pressing Escape, or tapping × closes it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '#lib/design/Icon.svelte';

	interface Props {
		open: boolean;
		name: string;
		/** What it does (shown only as fallback when no `face` snippet is provided). */
		text?: string;
		/** When it can be played (shown only as fallback when no `face` snippet is provided). */
		when?: string;
		/** A stroked glyph on a 24-unit grid (fallback when no `face` or `img`). */
		icon?: string;
		/** The card's painted picture (fallback when no `face`). */
		img?: string;
		/** The game's own card face, drawn large as the hero highlight. */
		face?: Snippet;
		/** The card's colour (a CSS value, fallback when no `face`). */
		color?: string;
		/** Its kind (fallback when no `face`). */
		kind?: string;
		/** Why it can't be played now (null: it can). */
		why?: string | null;
		/** The button's verb ("Craft" where playing the card means making it). */
		verb?: string;
		/** While it can't be played, say why and offer no Play button. */
		hideBlocked?: boolean;
		/** False for a card that's never played (a relic). */
		playable?: boolean;
		/** Landscape / wider card aspect (e.g. Driftwake 3:2 contracts). */
		wide?: boolean;
		busy?: boolean;
		onplay?: () => void;
	}
	let {
		open = $bindable(),
		name,
		text = '',
		when = '',
		icon,
		img,
		face,
		color = 'var(--accent)',
		kind = '',
		why = null,
		verb = 'Play',
		hideBlocked = false,
		playable = true,
		wide = false,
		busy = false,
		onplay
	}: Props = $props();

	let el = $state<HTMLDialogElement>();
	$effect(() => {
		if (!el) return;
		if (open && !el.open) {
			el.showModal();
			el.focus();
		} else if (!open && el.open) {
			el.close();
		}
	});

	const blocked = $derived(hideBlocked && !!why);
	const showPlay = $derived(playable && !blocked);
</script>

<dialog
	bind:this={el}
	class="spotlight"
	aria-label={name}
	tabindex="-1"
	onclose={() => (open = false)}
	onclick={(e) => e.target === el && (open = false)}
>
	<div class="stage" class:wide>
		<div class="top-row">
			<button
				type="button"
				class="close-btn"
				onclick={() => (open = false)}
				aria-label="Close"
			>
				<Icon name="close" size={20} />
			</button>
		</div>

		<div class="hero">
			{#if face}
				<div class="face">{@render face()}</div>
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
				<div class="fallback-copy">
					<p class="text-sm leading-relaxed">{text}</p>
					{#if when}<p class="text-xs opacity-75">{when}</p>{/if}
				</div>
			{/if}
		</div>

		{#if playable || why}
			<div class="actions">
				{#if why}
					<p class="reason" role="status">{why}</p>
				{/if}
				{#if showPlay}
					<button
						type="button"
						class="play-btn"
						class:ready={!why && !busy}
						data-tut="play-card"
						disabled={!!why || busy}
						onclick={() => {
							// play first: closing can unmount the caller's block (and what it read the card from)
							onplay?.();
							open = false;
						}}
					>
						{verb}
						{name}
					</button>
				{/if}
			</div>
		{/if}
	</div>
</dialog>

<style>
	.spotlight {
		margin: auto;
		max-width: calc(100vw - 1.5rem);
		max-height: calc(100dvh - 1.5rem);
		border: 0;
		background: transparent;
		padding: 0;
		overflow: visible;
		color: var(--on-night, #fff);
	}
	.spotlight::backdrop {
		background: rgb(8 10 16 / 0.38);
	}
	.stage {
		--card-w: min(68vw, 14.5rem);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		padding: 0.5rem;
	}
	.stage.wide {
		--card-w: min(88vw, 22rem);
	}
	.top-row {
		display: flex;
		width: var(--card-w);
		justify-content: flex-end;
	}
	.close-btn {
		display: inline-grid;
		width: 2.75rem;
		height: 2.75rem;
		place-items: center;
		border-radius: 999px;
		border: 1px solid rgb(255 255 255 / 0.28);
		background: rgb(12 16 24 / 0.72);
		color: var(--on-night, #fff);
		cursor: pointer;
		transition:
			background-color 0.15s,
			border-color 0.15s;
	}
	.close-btn:hover {
		background: rgb(12 16 24 / 0.92);
		border-color: rgb(255 255 255 / 0.55);
	}
	.close-btn:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.hero {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
	}
	.face {
		width: var(--card-w);
		border-radius: 0.72rem;
		box-shadow: 0 20px 44px rgb(0 0 0 / 0.55);
	}
	.fallback-copy {
		max-width: 20rem;
		border-radius: 0.85rem;
		background: rgb(12 16 24 / 0.78);
		padding: 0.65rem 0.9rem;
		text-align: center;
	}
	.actions {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		width: var(--card-w);
	}
	.reason {
		border-radius: 999px;
		background: rgb(12 16 24 / 0.8);
		border: 1px solid rgb(255 255 255 / 0.18);
		padding: 0.3rem 0.85rem;
		font-size: 0.8125rem;
		font-weight: 500;
		text-align: center;
		color: rgb(238 242 248 / 0.94);
	}
	.play-btn {
		display: inline-flex;
		width: 100%;
		min-height: 2.85rem;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		border-radius: 999px;
		border: 2px solid var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
		padding: 0.55rem 1.35rem;
		font-size: 0.95rem;
		font-weight: 750;
		cursor: pointer;
		box-shadow:
			0 6px 20px rgb(0 0 0 / 0.45),
			0 0 20px color-mix(in oklab, var(--accent) 45%, transparent);
		transition:
			filter 0.15s,
			opacity 0.15s;
	}
	.play-btn:hover:not(:disabled) {
		filter: brightness(1.07);
	}
	.play-btn:disabled {
		border-color: rgb(255 255 255 / 0.18);
		background: rgb(18 22 32 / 0.75);
		color: rgb(220 226 236 / 0.55);
		box-shadow: none;
		cursor: not-allowed;
	}
	.play-btn:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 3px;
	}
	/* Fallback card when a game doesn't supply a `face` snippet */
	.card {
		display: flex;
		width: 11rem;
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
			0 18px 36px rgb(0 0 0 / 0.6);
		text-align: center;
	}
	.card.painted {
		position: relative;
		width: 13rem;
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
</style>
