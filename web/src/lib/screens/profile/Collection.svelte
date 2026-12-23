<!--
	The profile's Looks: every game's looks in one place. Pick a game, see its table in the
	preview, and tap a style in each slot. Styles you can use are buttons; with the shop open, the
	rest show their price and link to it. The choice is the same one the lobby's picker makes (kept
	in this browser).
-->
<script lang="ts">
	import ChipRow from '#lib/design/ChipRow.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import LookPreview from '#lib/design/LookPreview.svelte';
	import SlotStyles from '#lib/design/SlotStyles.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import { SLOTS, skinsFor } from '#lib/skins/catalog.js';
	import { choose, pickedSkin } from '#lib/skins/look.svelte.js';

	interface Props {
		games: { id: GameId; name: string }[];
		/** The game shown first. */
		game?: GameId;
		/** Items this browser's account owns. */
		owned?: string[];
		/** The shop, or null while sales are off. */
		store?: string | null;
		/** Coin prices by item id, for styles you don't own. */
		prices?: Readonly<Record<string, number>>;
	}
	let { games, game: initial, owned = [], store = null, prices = {} }: Props = $props();

	let picked = $state<GameId | null>(null);
	const choices = (g: GameId) => SLOTS[g].some((sl) => skinsFor(g, sl.id).length > 1);
	/** Games with looks to choose between lead. */
	const ordered = $derived([...games].sort((a, b) => +choices(b.id) - +choices(a.id)));
	const game = $derived(picked ?? initial ?? ordered[0]!.id);
	const slots = $derived(SLOTS[game]);
</script>

<ChipRow
	options={ordered.map((g) => ({ value: g.id, label: g.name }))}
	value={game}
	label="Game"
	onchange={(v) => (picked = v)}
/>

<div class="mt-6 grid items-start gap-8 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
	<div class="xl:sticky xl:top-24">
		<LookPreview
			{game}
			skins={slots.map((sl) => pickedSkin(game, sl.id))}
			class="aspect-[8/5] w-full"
		/>
		<p class="mt-3 text-sm text-ink-soft">
			{[...new Set(slots.map((sl) => pickedSkin(game, sl.id).name))].join(' · ')}
		</p>
	</div>

	<div class="space-y-8">
		{#if !choices(game)}
			<p class="text-ink-soft">{games.find((g) => g.id === game)?.name} has one look so far.</p>
		{/if}
		{#each slots as sl (sl.id)}
			{@const on = pickedSkin(game, sl.id).id}
			<SlotStyles
				{game}
				slot={sl}
				note={sl.scope === 'room' ? 'Tables you host' : 'Yours'}
				{owned}
				{store}
				{prices}
				heading="h2"
				wide
				isOn={(s) => s.id === on}
				onpick={(s) => choose(game, sl.id, s.id)}
			/>
		{/each}
		{#if store}
			<a class="btn-secondary w-full" href={store}>
				<Icon name="palette" size={18} /> More looks in the shop
			</a>
		{/if}
	</div>
</div>
