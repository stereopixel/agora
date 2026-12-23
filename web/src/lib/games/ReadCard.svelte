<!--
	One of your cards, opened: the game's own card face drawn large (everything it does is written on
	it), with the Play button under it. Clicking outside, Escape or × closes it.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '#lib/design/Icon.svelte';

	interface Props {
		open: boolean;
		name: string;
		/** The game's own card face. */
		face: Snippet;
		/** Why it can't be played now (null: it can). */
		why?: string | null;
		/** The button's verb ("Craft" where playing the card means making it). */
		verb?: string;
		/** While it can't be played, say why and offer no Play button. */
		hideBlocked?: boolean;
		/** False for a card that's never played (a relic). */
		playable?: boolean;
		busy?: boolean;
		onplay?: () => void;
	}
	let {
		open = $bindable(),
		name,
		face,
		why = null,
		verb = 'Play',
		hideBlocked = false,
		playable = true,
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
	<div class="stage">
		<div class="top-row">
			<button type="button" class="close-btn" onclick={() => (open = false)} aria-label="Close">
				<Icon name="close" size={20} />
			</button>
		</div>

		<div class="face">{@render face()}</div>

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
	/* it takes focus only so Escape and Tab start here: nothing to ring */
	.spotlight:focus {
		outline: none;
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

	.face {
		width: var(--card-w);
		border-radius: 0.72rem;
		box-shadow: 0 20px 44px rgb(0 0 0 / 0.55);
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
</style>
