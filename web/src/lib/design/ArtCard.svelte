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
			<img src={back} alt="" class="art-bg" draggable="false" />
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
				<img src={art} alt="" class="art-bg" style:object-position={artPos} draggable="false" />
			{/if}
			{#if topLeft}
				<span class="corner tl">{@render topLeft()}</span>
			{/if}
			{#if topRight}
				<span class="corner tr">{@render topRight()}</span>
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
		box-shadow:
			0 0 0 3px var(--accent),
			var(--shadow-card, 0 6px 16px rgb(0 0 0 / 0.5));
	}
	.selected {
		outline: 2px solid var(--accent);
		outline-offset: 2px;
	}
	@container (max-width: 96px) {
		.corner {
			top: 0.24rem;
		}
		.tl {
			left: 0.24rem;
		}
		.tr {
			right: 0.24rem;
		}
		.hdr {
			padding: 0.22rem 0.3rem 0.45rem;
		}
		.ftr {
			padding: 1.1rem 0.3rem 0.32rem;
		}
	}
</style>
