<!--
	A Briarwood card face: its suit along the top, its name, its crafting cost as suit badges, and
	what kind of card it is. A hidden card (`face` null) shows the back. Sized by its container
	(the hand gives each card its width); every row is one height so a hand never jumps.
-->
<script lang="ts">
	import { ITEM_NAME, SUIT_NAME, cardOf } from './data.js';
	import SuitGlyph from './SuitGlyph.svelte';
	import { PX } from './px.js';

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
	<div class="back size-full rounded-lg" aria-hidden="true"></div>
{:else if small}
	<div
		class="paper flex h-8 items-center gap-1.5 rounded-md px-1.5 text-xs font-semibold"
		style:--suit="var(--bw-{d.suit})"
	>
		<SuitGlyph suit={d.suit} size={16} />
		<span class="truncate">{d.name}</span>
	</div>
{:else}
	<div class="sizer size-full">
		<div
			class="paper flex aspect-[5/7] size-full flex-col overflow-hidden rounded-lg"
			style:--suit="var(--bw-{d.suit})"
			aria-label="{d.name}, {SUIT_NAME[d.suit]}"
		>
			<div class="band flex h-[18%] items-center justify-between px-[6%]">
				<SuitGlyph suit={d.suit} size={18} />
				<span class="flex gap-0.5" title="Craft cost">
					{#each d.cost as c, i (i)}
						{#if c === 'any'}
							<span class="any inline-block size-3.5 rounded-full"></span>
						{:else}
							<SuitGlyph suit={c.suit} size={14} />
						{/if}
					{/each}
				</span>
			</div>
			<div class="art" aria-hidden="true">
				<img src="{PX}/card-{d.suit}.png" alt="" class="view pixelated" draggable="false" />
				<img src="{PX}/{emblem}.png" alt="" class="emblem pixelated" draggable="false" />
			</div>
			<p class="name px-[7%] pt-[6%] leading-tight font-semibold">{d.name}</p>
			<p class="kind mt-auto px-[7%] pb-[8%]">{kind}</p>
		</div>
	</div>
{/if}

<style>
	.paper {
		background: var(--bw-card);
		color: var(--bw-card-ink);
		box-shadow: var(--shadow-card, 0 1px 2px rgb(0 0 0 / 0.3));
		border-left: 4px solid var(--suit);
	}
	.band {
		background: var(--suit);
	}
	.sizer {
		container-type: inline-size;
	}
	/* pixel art at whole-pixel scales only: the view is cropped, never stretched */
	.art {
		position: relative;
		flex: none;
		height: 34%;
		overflow: hidden;
		box-shadow: inset 0 -2px 0 rgb(0 0 0 / 0.25);
	}
	.art img {
		position: absolute;
		left: 50%;
		max-width: none;
		translate: -50% 0;
	}
	.view {
		bottom: 0;
		width: round(up, 100cqw, 64px);
	}
	.emblem {
		bottom: 8%;
		width: max(16px, round(down, 36cqw, 16px));
		filter: drop-shadow(1px 2px 0 rgb(0 0 0 / 0.35));
	}
	.name {
		/* sized so the longest word fits a line: a name never breaks inside a word */
		font-size: clamp(0.5rem, 13cqw, 0.9rem);
		word-break: keep-all;
	}
	.kind {
		font-size: clamp(0.55rem, 12cqw, 0.72rem);
		color: color-mix(in srgb, var(--bw-card-ink) 70%, transparent);
	}
	.any {
		background: white;
		border: 2px solid var(--bw-card-ink);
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
