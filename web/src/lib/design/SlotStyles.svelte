<!--
	One slot's styles (a card back, the table, the board…): its name, what it is for, who sees it,
	and a card per style you can use. Styles you can use are buttons; with the shop open, the rest
	show their price and link to it. The lobby's look picker and the profile's collection both list
	slots this way; they differ only in what a tap does and which card is in use.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import LookCard from './LookCard.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import { skinsFor, type Skin, type SlotDef } from '#lib/skins/catalog.js';
	import { owns } from '#lib/skins/resolve.js';
	import { skinTag } from '#lib/skins/shop.js';

	interface Props {
		game: GameId;
		slot: SlotDef;
		/** Who sees this pick ("Everyone sees yours", "Tables you host"…). */
		note: string;
		/** Whether a style is the one in use. */
		isOn: (s: Skin) => boolean;
		/** Tapping a style you can use. */
		onpick: (s: Skin) => void;
		/** Items this browser's account owns. */
		owned?: readonly string[];
		/** The shop, or null while sales are off. */
		store?: string | null;
		/** Coin prices by item id, for styles you don't own. */
		prices?: Readonly<Record<string, number>>;
		/** The seat colour pieces are shown in. */
		seat?: number;
		/** The slot's heading: a page section or a sheet's. */
		heading?: 'h2' | 'h3';
		/** Extra cards before the styles (the lobby's "the host's pick"). */
		lead?: Snippet;
		/** Cards a row on a wide screen. */
		wide?: boolean;
	}
	let {
		game,
		slot,
		note,
		isOn,
		onpick,
		owned = [],
		store = null,
		prices = {},
		seat,
		heading = 'h3',
		lead,
		wide = false
	}: Props = $props();

	/** What can be shown here: the styles you can use, and with the shop open, the rest too. */
	const styles = $derived(skinsFor(game, slot.id).filter((s) => store || owns(s, owned)));
</script>

<section aria-labelledby="slot-{slot.id}">
	<div class="flex items-baseline justify-between gap-3">
		<svelte:element
			this={heading}
			id="slot-{slot.id}"
			class={heading === 'h2' ? 'text-lg font-semibold' : 'font-semibold'}
		>
			{slot.label}
		</svelte:element>
		<span class="tag">{note}</span>
	</div>
	<p class="mt-1 text-sm text-ink-soft">{slot.hint}.</p>
	<ul class="mt-3 grid grid-cols-2 gap-3 {wide ? 'sm:grid-cols-3' : ''}">
		{@render lead?.()}
		{#each styles as s (s.id)}
			<li>
				<LookCard
					skin={s}
					{seat}
					on={isOn(s)}
					tag={skinTag(s, owned, prices)}
					href="{store}?item={s.id}"
					onpick={owns(s, owned) ? () => onpick(s) : undefined}
				/>
			</li>
		{/each}
	</ul>
</section>
