<!--
	A Briarwood card: the suit's woodland view with its painted medallion on the corner and the
	card's item or emblem on the other, then its name, what kind of card it is, and its crafting
	cost as painted suit badges. A hidden card (`face` null) shows the back. Sized by its container
	(the hand gives each card its width); every row is one height so a hand never jumps.
-->
<script lang="ts">
	import { ITEM_NAME, SUIT_NAME, cardOf } from './data.js';
	import SuitGlyph from './SuitGlyph.svelte';
	import { ART } from './px.js';

	interface Props {
		face: number | null;
		/** Compact: one line (the Edict, the discard pile). */
		small?: boolean;
	}
	let { face, small = false }: Props = $props();
	const d = $derived(face === null ? undefined : cardOf(face));
	/** The art window: the suit's woodland view, and the card's item or the emblem of its kind. */
	const emblem = $derived.by(() => {
		if (!d) return '';
		switch (d.kind.type) {
			case 'item':
				return `item-${d.kind.item}`;
			case 'persistent':
				return 'emblem-keep';
			default:
				return `emblem-${d.kind.type}`;
		}
	});
	const kind = $derived.by(() => {
		if (!d) return '';
		switch (d.kind.type) {
			case 'item':
				return `${ITEM_NAME[d.kind.item]} · ${d.kind.points} pt`;
			case 'persistent':
				return 'Keep';
			case 'wrath':
				return 'Wrath';
			case 'ambush':
				return 'Ambush';
			case 'dominance':
				return 'Dominance';
		}
	});
</script>

{#if !d}
	<div class="back card size-full rounded-lg" aria-hidden="true"></div>
{:else if small}
	<div
		class="paper card flex h-8 items-center gap-1.5 rounded-md px-1.5 text-xs font-semibold"
		style:--suit="var(--bw-{d.suit})"
	>
		<SuitGlyph suit={d.suit} size={20} />
		<span class="truncate">{d.name}</span>
	</div>
{:else}
	<div class="sizer size-full">
		<div
			class="paper card flex aspect-[5/7] size-full flex-col overflow-hidden rounded-lg"
			style:--suit="var(--bw-{d.suit})"
			aria-label="{d.name}, {SUIT_NAME[d.suit]}"
		>
			<div class="art" aria-hidden="true">
				<img src={ART.href(`card-${d.suit}`)} alt="" class="view" draggable="false" />
				<SuitGlyph suit={d.suit} size={32} class="medal" />
				<img src={ART.href(emblem)} alt="" class="emblem" draggable="false" />
			</div>
			<div
				class="words flex flex-1 flex-col items-center justify-center gap-[3%] px-[6%] text-center"
			>
				<p class="name leading-tight font-semibold">{d.name}</p>
				<p class="kind">{kind}</p>
			</div>
			<div class="cost flex items-center justify-center gap-[3%] px-[6%]" title="Craft cost">
				{#each d.cost as c, i (i)}
					{#if c === 'any'}
						<span class="any" role="img" aria-label="any suit"></span>
					{:else}
						<SuitGlyph suit={c.suit} size={20} class="pip" />
					{/if}
				{/each}
			</div>
		</div>
	</div>
{/if}

<style>
	.paper {
		background: var(--bw-card);
		color: var(--bw-card-ink);
		border: 3px solid var(--suit);
		box-shadow: var(--shadow-card, 0 1px 2px rgb(0 0 0 / 0.3));
	}
	.sizer {
		container-type: inline-size;
	}
	.art {
		position: relative;
		flex: none;
		height: 38%;
		overflow: hidden;
		border-bottom: 3px solid var(--suit);
	}
	.view {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: none;
		object-fit: cover;
	}
	.art :global(.medal) {
		position: absolute;
		top: 4%;
		left: 4%;
		width: clamp(22px, 30cqw, 40px);
		height: auto;
		filter: drop-shadow(1px 2px 1px rgb(0 0 0 / 0.45));
	}
	.emblem {
		position: absolute;
		right: 4%;
		bottom: 6%;
		width: clamp(20px, 28cqw, 36px);
		max-width: none;
		filter: drop-shadow(1px 2px 1px rgb(0 0 0 / 0.45));
	}
	.name {
		/* sized so the longest word fits a line: a name never breaks inside a word */
		font-size: clamp(0.5rem, 13cqw, 0.9rem);
		word-break: keep-all;
	}
	.kind {
		font-size: clamp(0.55rem, 11cqw, 0.72rem);
		color: color-mix(in srgb, var(--bw-card-ink) 70%, transparent);
	}
	.cost {
		min-height: clamp(20px, 22cqw, 30px);
		padding-block: 3%;
		background: color-mix(in srgb, var(--suit) 18%, var(--bw-card));
		border-top: 2px solid var(--suit);
	}
	.cost :global(.pip),
	.any {
		width: clamp(14px, 17cqw, 24px);
		height: clamp(14px, 17cqw, 24px);
	}
	/* any suit: the four medallions' colours in quarters */
	.any {
		display: inline-block;
		border-radius: 50%;
		border: 2px solid var(--bw-card-edge);
		background: conic-gradient(
			var(--bw-fox) 0 25%,
			var(--bw-rabbit) 0 50%,
			var(--bw-bird) 0 75%,
			var(--bw-mouse) 0
		);
	}
	.back {
		background: repeating-linear-gradient(
			45deg,
			var(--back-a, var(--bw-forest)) 0 6px,
			var(--back-b, var(--bw-forest-2)) 6px 12px
		);
		border: 2px solid var(--bw-card);
	}
</style>
