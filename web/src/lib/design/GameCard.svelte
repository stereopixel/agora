<!--
	Every painted card in every game (docs/ui-standard.md, "A card"): the painting fills it to one
	dark edge, and what it says sits on plates over the art. From the top: a name bar (its symbol,
	name and cost), the art, a type line and a half-clear box with all it does. Nothing is ever cut
	off: a long text makes its box taller, and the card with it.

	The card sheds plates as it gets narrower, never letters: under 8.25rem the type line gives way
	to the text; under 5.3rem the text gives way to the type line (the card opens to be read); under
	4.25rem only the name bar is left. With `onclick` it is a button.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import ActMark from './ActMark.svelte';

	interface Props {
		/** The painting; or draw one with `picture`. */
		art?: string | null;
		/** `object-position` of the painting. */
		pos?: string;
		/** What stands in for a painting (a maker's badge on its colour). */
		picture?: Snippet;
		name?: string;
		/** Before the name: its suit or kind, as a symbol. */
		lead?: Snippet;
		/** At the right of the name: what it costs, or how many there are. */
		cost?: Snippet;
		/** The type line: "Crew", "Development card". */
		kind?: string;
		/** At the right of the type line: what it is worth. */
		side?: Snippet;
		/** What it does. */
		text?: string;
		/** The box is symbols that read at any size: it never gives way. */
		keep?: boolean;
		/** More in the box, after `text`: symbols, needs, what it pays. */
		rules?: Snippet;
		/** Pinned over the bottom corner: how many you hold. */
		stat?: Snippet;
		/** The game's colour for this card: tints the plates and their edges. */
		tone?: string;
		/** Face down, with an optional label. */
		back?: string | null;
		note?: string;
		/** Fills its box instead of keeping 5 : 7. */
		fill?: boolean;
		/** Very small but laid out on its own (not fanned): the whole name, over two lines. */
		alone?: boolean;
		/** More of the same under it. */
		many?: boolean;
		on?: boolean;
		/** Something to act on: the marching edge. */
		lit?: boolean;
		dim?: boolean;
		label?: string;
		onclick?: () => void;
		/** Over the art (dice on a guest). */
		children?: Snippet;
	}
	let {
		art = null,
		pos = '50% 25%',
		picture,
		name = '',
		lead,
		cost,
		kind = '',
		side,
		text = '',
		rules,
		keep = false,
		stat,
		tone = 'var(--card-ink)',
		back = null,
		note = '',
		fill = false,
		alone = false,
		many = false,
		on = false,
		lit = false,
		dim = false,
		label,
		onclick,
		children
	}: Props = $props();
	/** One long word ("Eavesdropper") is set smaller, so it is never cut. */
	const long = $derived(Math.max(0, ...name.split(/[\s-]/).map((w) => w.length)) > 9);
	const says = $derived(!!text || !!rules);
	/** Both sizes of a painting that has them. */
	const srcset = (src: string) =>
		!src.includes('@2x') && src.includes('.webp')
			? `${src} 1x, ${src.replace('.webp', '@2x.webp')} 2x`
			: undefined;
</script>

<svelte:element
	this={onclick ? 'button' : 'span'}
	type={onclick ? 'button' : undefined}
	role={onclick ? undefined : label ? 'group' : undefined}
	class="game-card"
	class:fill
	class:alone
	class:many
	class:on
	class:dim
	aria-label={label}
	aria-pressed={onclick ? on : undefined}
	style:--tone={tone}
	{onclick}
>
	<span class="face">
		{#if back}
			<img class="art" src={back} srcset={srcset(back)} alt="" draggable="false" />
			{#if note}<b class="note num">{note}</b>{/if}
		{:else}
			{#if art}
				<img
					class="art"
					src={art}
					srcset={srcset(art)}
					style:object-position={pos}
					alt=""
					draggable="false"
				/>
			{:else if picture}<span class="art drawn">{@render picture()}</span>{/if}
			{#if name}
				<span class="slab top">
					{#if lead}<span class="lead">{@render lead()}</span>{/if}
					<b class="name" class:long>{name}</b>
					{#if cost}<span class="cost num">{@render cost()}</span>{/if}
				</span>
			{/if}
			<span class="window">{@render children?.()}</span>
			{#if kind || says}
				<span class="foot" class:says class:keep>
					{#if kind || side}
						<span class="slab type">
							<span>{kind}</span>{#if side}<span class="side num">{@render side()}</span>{/if}
						</span>
					{/if}
					{#if says}
						<span class="box">
							{#if text}<span class="text">{text}</span>{/if}
							{@render rules?.()}
						</span>
					{/if}
				</span>
			{/if}
		{/if}
	</span>
	{#if stat}<b class="stat num">{@render stat()}</b>{/if}
	{#if lit}<ActMark radius={12} inset={3} still={on} />{/if}
</svelte:element>

<style>
	.game-card {
		--edge: color-mix(in srgb, var(--tone) 60%, var(--card-ink));
		position: relative;
		display: grid;
		width: 100%;
		min-width: 0;
		aspect-ratio: 5 / 7;
		border-radius: 0.7rem;
		color: var(--card-ink);
		text-align: left;
		text-shadow: none;
		transition: translate 140ms ease;
	}
	.fill {
		height: 100%;
		aspect-ratio: auto;
	}
	.face {
		container: card / inline-size;
		position: relative;
		display: flex;
		min-width: 0;
		overflow: hidden;
		flex-direction: column;
		border: var(--card-rim, 3px) solid var(--card-ground);
		border-radius: inherit;
		background: var(--card-ground);
		isolation: isolate;
	}
	.many .face {
		box-shadow:
			3px 3px 0 0 var(--edge),
			5px 5px 0 0 var(--card-ground);
	}
	/* past the painting's own cut edge, which is never quite clean */
	.art {
		position: absolute;
		z-index: -1;
		inset: -3%;
		width: 106%;
		max-width: none;
		height: 106%;
		object-fit: cover;
	}
	.drawn {
		display: grid;
		place-items: center;
		background: radial-gradient(
			circle at 50% 38%,
			color-mix(in srgb, var(--tone) 62%, var(--card-ground)),
			var(--card-ground) 90%
		);
	}
	.slab {
		display: flex;
		align-items: center;
		border: 1.5px solid var(--edge);
		border-radius: 0.45rem;
		background: color-mix(in srgb, var(--tone) 26%, var(--card-ground));
	}
	.top {
		flex-wrap: wrap;
		gap: 0.1rem 0.3rem;
		margin: clamp(0.15rem, 2.5cqw, 0.45rem) clamp(0.15rem, 2.5cqw, 0.45rem) 0;
		padding: clamp(0.12rem, 1.6cqw, 0.35rem) clamp(0.25rem, 3cqw, 0.6rem);
	}
	.name {
		min-width: min-content;
		flex: 1;
		overflow-wrap: break-word;
		font: 800 clamp(0.75rem, 8.4cqw, 1.45rem) / 1.12 var(--font-brand);
	}
	.long {
		font-size: clamp(0.66rem, 7.4cqw, 1.3rem);
		letter-spacing: -0.02em;
	}
	/* a long cost drops under the name rather than squeezing it */
	.top:has(.cost > :global(:nth-child(2))) .name {
		min-width: max(3.9rem, 52cqw);
	}
	.lead,
	.cost,
	.side {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: 0.15rem;
	}
	.cost {
		margin-left: auto;
		font-size: clamp(0.8rem, 8.4cqw, 1.35rem);
		font-weight: 800;
	}
	.lead :global(:is(img, svg)),
	.cost :global(:is(img, svg)),
	.side :global(:is(img, svg)) {
		width: clamp(0.9rem, 10cqw, 1.7rem);
		height: clamp(0.9rem, 10cqw, 1.7rem);
		object-fit: contain;
	}
	/* the art shows through here, whatever the text needs */
	.window {
		position: relative;
		min-height: var(--card-window, clamp(0.9rem, 24cqw, 5rem));
		flex: 1;
	}
	.foot {
		margin: 0 clamp(0.15rem, 2.5cqw, 0.45rem) clamp(0.15rem, 2.5cqw, 0.45rem);
	}
	.type {
		position: relative;
		justify-content: space-between;
		gap: 0.3rem;
		padding: clamp(0.08rem, 1cqw, 0.2rem) clamp(0.25rem, 3cqw, 0.6rem);
		font-size: clamp(0.72rem, 6cqw, 1rem);
		font-weight: 700;
		line-height: 1.2;
	}
	.box {
		display: grid;
		gap: clamp(0.2rem, 2cqw, 0.45rem);
		border: 1.5px solid var(--edge);
		border-radius: 0.45rem;
		background: color-mix(in srgb, var(--card-ground) 78%, transparent);
		padding: clamp(0.2rem, 2.6cqw, 0.6rem) clamp(0.28rem, 3.4cqw, 0.7rem);
		font-size: clamp(0.74rem, 6.6cqw, 1.1rem);
		line-height: 1.28;
	}
	/* the box hangs from its type line */
	.type + .box {
		margin-inline: 0.2rem;
		border-top: 0;
		border-radius: 0 0 0.45rem 0.45rem;
	}
	@container card (max-width: 8.25rem) {
		.says .type {
			display: none;
		}
		.says .type + .box {
			margin-inline: 0;
			border-top: 1.5px solid var(--edge);
			border-radius: 0.45rem;
		}
	}
	@container card (max-width: 5.3rem) {
		.says:not(.keep) .box {
			display: none;
		}
		.says:not(.keep) .type {
			display: flex;
		}
	}
	@container card (max-width: 4.25rem) {
		.foot {
			display: none;
		}
		.cost {
			display: none;
		}
		/* too small for a floating plate: a band across the top */
		.top {
			margin: 0;
			justify-content: center;
			border-width: 0 0 1.5px;
			border-radius: 0;
			padding: 0.12rem 0.1rem;
		}
		.name {
			min-width: 0;
			font: 700 clamp(0.6rem, 23cqw, 0.6875rem) / 1.15 var(--font-sans);
			white-space: nowrap;
			text-align: center;
		}
		.long {
			font-size: 0.6rem;
		}
		/* a card laid out on its own shows its whole name: over two lines, without the suit */
		.alone .lead {
			display: none;
		}
		.alone .name {
			white-space: normal;
			letter-spacing: -0.03em;
		}
		.alone .long {
			font-size: clamp(0.46rem, 12.6cqw, 0.6rem);
		}
	}
	.stat {
		position: absolute;
		z-index: 2;
		right: -0.25rem;
		bottom: -0.25rem;
		min-width: 1.6rem;
		border: 2px solid var(--surface);
		border-radius: 99px;
		background: var(--ink);
		padding-inline: 0.25rem;
		color: var(--surface);
		font-size: 0.95rem;
		line-height: 1.4rem;
		text-align: center;
	}
	.note {
		margin: auto;
		border-radius: 99px;
		background: var(--card-ground);
		padding: 0.1rem 0.5rem;
		font-size: 0.8rem;
	}
	button:hover .art {
		filter: brightness(1.12);
	}
	.on {
		translate: 0 -0.3rem;
	}
	.on .face {
		outline: 3px solid var(--accent);
	}
	.dim .face {
		filter: saturate(0.35) brightness(0.72);
	}
	@media (prefers-reduced-motion: reduce) {
		.game-card {
			transition: none;
		}
	}
</style>
