<!--
	Your cards, fanned along a shallow arc. Each card is a button (named by `label`): playable
	ones lift on hover/focus, selected ones rise with an accent outline, the rest sink and fade
	while it's your move. The fan tightens as the hand grows so thirteen cards still fit a phone,
	always leaving each card's index visible. Left/right arrows move between playable cards.
-->
<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import { tooltip } from './tooltip.js';

	interface Props {
		cards: T[];
		key: (card: T) => string | number;
		label: (card: T) => string;
		/** Draws one card at full width of its slot. */
		face: Snippet<[T]>;
		/** Can this card be clicked now? */
		enabled?: (card: T) => boolean;
		selected?: (card: T) => boolean;
		/** It's your move: unplayable cards dim. */
		active?: boolean;
		onpick?: (card: T) => void;
		/** What a card does, shown when a mouse rests on it. */
		tip?: (card: T) => string;
		/** A card that can't be picked now still opens to be read. */
		onread?: (card: T) => void;
		/** For selection (passing): `aria-pressed` on every card. */
		toggles?: boolean;
		/** Cards side by side, three to a row, nothing overlapped: for cards with text, in a column. */
		rows?: boolean;
		/** The widest a card gets, in px. */
		most?: number;
		/** Cards that fit the row side by side do, as big as the row allows, instead of a tight fan. */
		roomy?: boolean;
		class?: string;
	}
	let {
		cards,
		key,
		label,
		face,
		enabled = () => false,
		selected = () => false,
		active = false,
		onpick,
		tip,
		onread,
		toggles = false,
		rows = false,
		most = 104,
		roomy = false,
		class: klass = ''
	}: Props = $props();

	const motion = $derived(prefersReducedMotion.current ? 0 : 1);
	const n = $derived(cards.length);
	/** Degrees between neighbours: wide for a few cards, tight for many. */
	const spread = $derived(n <= 1 ? 0 : Math.min(5, 24 / (n - 1)));
	/** Card width and how far apart cards sit, from the room there is: never more than 62% apart. */
	let room = $state(360);
	/** The widest a card can be with all of them side by side (4px apart). */
	const apart = $derived(Math.floor((room - 24) / Math.max(n, 1)) - 4);
	const width = $derived(
		rows
			? Math.max(58, Math.min(112, Math.floor((room - 32) / 3)))
			: Math.max(58, Math.min(most, roomy ? Math.max(room * 0.13, apart) : room * 0.13))
	);
	const step = $derived(
		n <= 1
			? width
			: roomy && n * (width + 4) <= room - 24
				? width + 4
				: Math.min(width * 0.66, (room - width - 24) / (n - 1))
	);

	function arrows(e: KeyboardEvent) {
		const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
		if (!d) return;
		const all = [...(e.currentTarget as HTMLElement).querySelectorAll('button')];
		const live = all.filter((b) => !b.disabled);
		const i = live.indexOf(document.activeElement as HTMLButtonElement);
		const next = live[(i + d + live.length) % live.length];
		if (next) {
			e.preventDefault();
			next.focus();
		}
	}
</script>

<div
	class="hand flex w-full justify-center {klass}"
	role="toolbar"
	aria-label="Your hand"
	class:rows
	bind:clientWidth={room}
	onkeydown={arrows}
	tabindex="-1"
	style="--w: {width}px; --gap: {step - width}px"
>
	{#each cards as c, i (key(c))}
		{@const off = i - (n - 1) / 2}
		{@const ok = enabled(c)}
		{@const sel = selected(c)}
		<button
			class="slot relative shrink-0"
			class:sel
			class:ok={ok && active}
			class:dim={active && !ok && !sel}
			style={rows
				? ''
				: `--r: ${off * spread}deg; --y: ${off ** 2 * spread * 0.25}px; z-index: ${i}`}
			disabled={!ok && !onread}
			aria-pressed={toggles ? sel : undefined}
			aria-label={label(c)}
			onclick={() => (ok ? onpick?.(c) : onread?.(c))}
			{@attach tooltip(tip?.(c))}
			in:fly={{ y: 90, duration: 380 * motion, delay: Math.min(i, 12) * 35 * motion }}
		>
			<span class="lift block">{@render face(c)}</span>
		</button>
	{/each}
</div>

<style>
	/* One card tall even when empty, so the table above doesn't grow as the hand runs out. */
	.hand {
		min-height: calc(var(--w) * 1.4);
	}
	.hand.rows {
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.rows .slot {
		--r: 0deg;
		--y: 0px;
	}
	.rows .slot + .slot {
		margin-left: 0;
	}
	/* lifting in a grid stays within the row's gap */
	.rows .slot.sel .lift {
		transform: translateY(-0.3rem);
	}
	.rows .slot.dim .lift {
		transform: none;
	}
	.slot {
		width: var(--w);
		transform: rotate(var(--r)) translateY(var(--y));
		border-radius: 8% / 5.7%;
		cursor: default;
	}
	.slot + .slot {
		margin-left: var(--gap);
	}
	.lift {
		transition:
			transform 0.22s var(--ease-out),
			filter 0.22s,
			opacity 0.22s;
	}
	.slot.ok {
		cursor: pointer;
	}
	.slot.ok:hover .lift,
	.slot.ok:focus-visible .lift {
		transform: translateY(-0.75rem);
	}
	.slot.sel .lift {
		transform: translateY(-1.5rem);
	}
	.slot.sel .lift :global(.card) {
		box-shadow:
			0 0 0 4px var(--accent),
			0 0 18px 2px color-mix(in srgb, var(--accent) 60%, transparent),
			0 10px 24px -6px rgb(0 0 0 / 0.5);
	}
	/* a picked card says so with more than its colour: a tick */
	.slot.sel .lift {
		position: relative;
	}
	.slot.sel .lift::after {
		content: '✓';
		position: absolute;
		top: -0.55rem;
		right: -0.45rem;
		z-index: 3;
		display: grid;
		width: 1.4rem;
		height: 1.4rem;
		place-items: center;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: 0.85rem;
		font-weight: 800;
		box-shadow: 0 1px 4px rgb(0 0 0 / 0.5);
	}
	.slot.dim .lift {
		transform: translateY(0.6rem);
		filter: brightness(0.72);
	}
	.slot:focus-visible {
		outline: none;
	}
	.slot:focus-visible .lift :global(.card) {
		box-shadow:
			0 0 0 3px var(--accent),
			var(--shadow-card);
	}
</style>
