<!--
	Shared painted card primitive for Agora's tabletop games (Driftwake, Emberholm, Taproom,
	Briarwood). Keeps full-bleed artwork uncropped at its native aspect ratio, scales typography
	via container queries, and exposes corner, header, footer, and center-overlay snippets.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** Painted artwork URL (null falls back to `back` or solid surface). */
		art?: string | null;
		/** Optional high-DPI (`@2x`) artwork URL for crisp rendering on retina / large views. */
		art2x?: string | null;
		/** `object-position` for the artwork; defaults to framing portraits cleanly. */
		artPos?: string;
		/** Native card aspect ratio. */
		aspect?: '2/3' | '3/2' | '5/7';
		/** Accent color for the border and subtle highlights (CSS color or var). */
		tone?: string;
		/** Space-separated RGB triplet for the dark scrims (e.g. `'10 15 26'`, `'24 14 8'`). */
		scrim?: string;
		/** Layout mode: `'cinema'` anchors content to the bottom; `'split'` pins header top & footer bottom. */
		frame?: 'cinema' | 'split';
		/** Face-down mode: renders this card-back image instead of front slots. */
		back?: string | null;
		/** Optional pill label on the card back (e.g. deck count). */
		backNote?: string;
		/** Muted / unplayable state. */
		dim?: boolean;
		/** Highlighted / playable glow ring. */
		glow?: boolean;
		/** Selected state. */
		selected?: boolean;
		/** Optional status tag in the top-left corner (e.g. "New", "VP") when `topLeft` is unused. */
		badge?: string | null;
		/** Accessible label for the card. */
		label?: string;
		class?: string;
		topLeft?: Snippet;
		topRight?: Snippet;
		header?: Snippet;
		footer?: Snippet;
		/** Center overlay (e.g. dice placed on a Taproom patron). */
		children?: Snippet;
	}

	let {
		art = null,
		art2x = null,
		artPos = '50% 20%',
		aspect = '2/3',
		tone = 'var(--accent)',
		scrim = '10 15 26',
		frame = 'cinema',
		back = null,
		backNote = '',
		dim = false,
		glow = false,
		selected = false,
		badge = null,
		label,
		class: klass = '',
		topLeft,
		topRight,
		header,
		footer,
		children
	}: Props = $props();

	const aspectCss = $derived(aspect === '3/2' ? '3 / 2' : aspect === '5/7' ? '5 / 7' : '2 / 3');
</script>

{#if back}
	<div
		class="sizer {klass}"
		style:--ac-aspect={aspectCss}
		style:--ac-tone={tone}
		role={label ? 'img' : undefined}
		aria-label={label}
		aria-hidden={label ? undefined : true}
	>
		<div class="card back" class:dim class:glow class:selected>
			<img
				src={back}
				srcset={back.includes('@2x') || !back.includes('.webp')
					? undefined
					: `${back} 1x, ${back.replace('.webp', '@2x.webp')} 2x`}
				alt=""
				class="art-bg"
				draggable="false"
			/>
			{#if backNote}<b class="back-note num">{backNote}</b>{/if}
		</div>
	</div>
{:else}
	<div
		class="sizer {klass}"
		style:--ac-aspect={aspectCss}
		style:--ac-tone={tone}
		style:--ac-scrim={scrim}
		role={label ? 'img' : undefined}
		aria-label={label}
	>
		<div class="card" class:split={frame === 'split'} class:dim class:glow class:selected>
			{#if art}
				<img
					src={art}
					srcset={art2x ? `${art} 1x, ${art2x} 2x` : undefined}
					alt=""
					class="art-bg"
					style:object-position={artPos}
					draggable="false"
				/>
			{/if}
			{#if topLeft}
				<span class="corner tl">{@render topLeft()}</span>
			{/if}
			{#if topRight}
				<span class="corner tr">{@render topRight()}</span>
			{/if}
			{#if badge}
				<span class="corner br"><span class="ac-badge">{badge}</span></span>
			{/if}
			{#if header}
				<div class="hdr">{@render header()}</div>
			{/if}
			{#if footer}
				<div class="ftr">{@render footer()}</div>
			{/if}
			{@render children?.()}
		</div>
	</div>
{/if}

<style>
	.sizer {
		container-type: inline-size;
		width: 100%;
		aspect-ratio: var(--ac-aspect, 2 / 3);
		/* The card's layered corners and footer (z-index 2–3) stay inside it, so a count or
		   badge a game pins on top of the card is never hidden behind them. */
		isolation: isolate;
	}
	.card {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		width: 100%;
		height: 100%;
		overflow: hidden;
		border-radius: 0.72rem;
		background: var(--night, var(--surface));
		color: var(--on-night, var(--ink));
		text-align: center;
		border: 2px solid color-mix(in srgb, var(--ac-tone) 82%, var(--accent));
		box-shadow:
			var(--shadow-card, 0 6px 16px rgb(0 0 0 / 0.5)),
			inset 0 0 0 1px rgb(255 255 255 / 0.16);
	}
	.card.split {
		justify-content: space-between;
	}
	.art-bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.corner {
		position: absolute;
		top: 0.35rem;
		z-index: 3;
		display: inline-flex;
		align-items: center;
	}
	.tl {
		left: 0.35rem;
	}
	.tr {
		right: 0.35rem;
	}
	.br {
		top: auto;
		bottom: 0.28rem;
		right: 0.28rem;
	}
	.hdr {
		position: relative;
		z-index: 2;
		padding: 0.32rem 0.45rem 0.65rem;
		background: linear-gradient(
			180deg,
			rgb(var(--ac-scrim) / 0.9) 0%,
			rgb(var(--ac-scrim) / 0.55) 68%,
			transparent 100%
		);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.08rem;
	}
	.ftr {
		position: relative;
		z-index: 2;
		width: 100%;
		padding: clamp(0.75rem, 11cqw, 1.55rem) clamp(0.32rem, 4cqw, 0.7rem)
			clamp(0.32rem, 3.8cqw, 0.65rem);
		background: linear-gradient(
			180deg,
			rgb(var(--ac-scrim) / 0) 0%,
			rgb(var(--ac-scrim) / 0.78) 28%,
			rgb(var(--ac-scrim) / 0.95) 68%,
			rgb(var(--ac-scrim) / 0.99) 100%
		);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: clamp(0.08rem, 1.2cqw, 0.2rem);
	}
	.card.split .ftr {
		padding: 0.35rem 0.4rem 0.35rem;
		background: none;
	}
	.back {
		display: grid;
		place-items: center;
		border-color: color-mix(in srgb, var(--ac-tone) 60%, var(--night, var(--surface)));
	}
	.back-note {
		position: relative;
		z-index: 2;
		border-radius: 999px;
		background: rgb(14 10 8 / 0.86);
		padding: 0.12rem 0.5rem;
		font-size: clamp(0.68rem, 13cqw, 0.84rem);
		color: var(--on-night, #fff);
	}
	.dim {
		opacity: 0.52;
	}
	.glow {
		border-color: var(--accent);
		box-shadow:
			0 0 0 2.5px var(--accent),
			0 0 16px color-mix(in oklab, var(--accent) 55%, transparent),
			var(--shadow-card, 0 6px 16px rgb(0 0 0 / 0.5));
	}
	.selected {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	.ac-badge {
		display: inline-flex;
		align-items: center;
		padding: 0.08rem 0.36rem;
		border-radius: 999px;
		background: var(--accent);
		color: var(--accent-ink);
		font-size: clamp(0.5rem, 9cqw, 0.68rem);
		font-weight: 800;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.55);
	}
	/* Shared typography & medallion classes available to all game cards inside ArtCard */
	.card :global(.ac-sub) {
		margin: 0;
		font-size: clamp(0.5rem, 8.5cqw, 0.66rem);
		font-weight: 800;
		letter-spacing: 0.07em;
		text-transform: uppercase;
		color: color-mix(in srgb, var(--ac-tone) 62%, var(--on-night, #fff));
		text-shadow: 0 1px 3px rgb(0 0 0 / 0.9);
		line-height: 1.05;
	}
	.card :global(.ac-title) {
		margin: 0;
		max-width: 100%;
		font-size: clamp(0.66rem, 13.5cqw, 1.05rem);
		font-weight: 800;
		line-height: 1.12;
		color: var(--on-night, #fff);
		text-shadow: 0 1px 4px rgb(0 0 0 / 0.95);
		text-wrap: balance;
	}
	.card :global(.ac-fx) {
		margin: 0.1rem 0 0;
		font-size: clamp(0.56rem, 9.4cqw, 0.78rem);
		line-height: 1.22;
		color: rgb(238 242 248 / 0.94);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.card :global(.ac-fx-box) {
		width: 100%;
		padding: clamp(0.2rem, 3cqw, 0.34rem) clamp(0.28rem, 4cqw, 0.46rem);
		border-radius: 0.48rem;
		background: rgb(var(--ac-scrim, 12 16 26) / 0.88);
		border: 1px solid color-mix(in srgb, var(--ac-tone) 60%, rgb(255 255 255 / 0.2));
		font-size: clamp(0.56rem, 9.4cqw, 0.76rem);
		line-height: 1.22;
		color: var(--on-night, #f1f5f9);
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.card :global(.ac-pill) {
		min-width: clamp(1.15rem, 20cqw, 1.75rem);
		height: clamp(1.15rem, 20cqw, 1.75rem);
		padding: 0 clamp(0.24rem, 4cqw, 0.45rem);
		border-radius: 999px;
		background: rgb(var(--ac-scrim, 15 18 28) / 0.92);
		border: 1.5px solid var(--ac-tone, var(--accent));
		color: var(--on-night, #fff);
		font-size: clamp(0.64rem, 12cqw, 0.88rem);
		font-weight: 800;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.16rem;
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.65);
	}
	@container (min-width: 200px) {
		.card :global(.ac-fx),
		.card :global(.ac-fx-box) {
			-webkit-line-clamp: unset;
			line-clamp: unset;
			overflow: visible;
		}
	}
	@container (max-width: 72px) {
		.corner:not(.br) {
			top: 0.22rem;
		}
		.br {
			bottom: 0.2rem;
			right: 0.2rem;
		}
		.tl {
			left: 0.22rem;
		}
		.tr {
			right: 0.22rem;
		}
		.hdr {
			padding: 0.2rem 0.26rem 0.4rem;
		}
		.ftr {
			padding: 0.9rem 0.26rem 0.26rem;
		}
		.card :global(.ac-sub),
		.card :global(.ac-fx),
		.card :global(.ac-fx-box) {
			display: none;
		}
	}
</style>
