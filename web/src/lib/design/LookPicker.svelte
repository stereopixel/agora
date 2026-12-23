<!--
	"Your look" for a game: a button that opens a sheet with a large preview and a row of style
	cards per slot.
	- Seat slots (card backs, pieces) are always yours, and everyone sees them.
	- Room slots (the table, the board): the host's pick dresses the table for everyone. A guest
	  can still see the table in a style of their own (`chooseView`); only they see it.
	Styles you can use are buttons; with the shop open, the others show their price and link to it.
	The choice is kept in this browser and goes into your seat's `Join` when the game starts.
-->
<script lang="ts">
	import Icon from './Icon.svelte';
	import LookPreview from './LookPreview.svelte';
	import Sheet from './Sheet.svelte';
	import SlotStyles from './SlotStyles.svelte';
	import SkinSwatch from './SkinSwatch.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import { SLOTS, skinById, skinsFor, type Skin, type SlotDef } from '#lib/skins/catalog.js';
	import { choose, chooseView, pickedSkin, viewFor } from '#lib/skins/look.svelte.js';

	interface Props {
		game: GameId;
		/** This browser's seat (pieces are shown in its colour). */
		seat: number;
		/** Whether this browser hosts the table (and so dresses it for everyone). */
		creator: boolean;
		/** Items this browser's account owns. */
		owned?: string[];
		/** The shop ("Get more looks"); null while sales are off. */
		store?: string | null;
		/** Coin prices by item id, to show on styles you don't own. */
		prices?: Readonly<Record<string, number>>;
		/** The game has started: the look is fixed for this table. */
		locked?: boolean;
	}
	let {
		game,
		seat,
		creator,
		owned = [],
		store = null,
		prices = {},
		locked = false
	}: Props = $props();

	let open = $state(false);
	const slots = $derived(SLOTS[game]);
	const hasChoices = $derived(slots.some((sl) => skinsFor(game, sl.id).length > 1));
	const view = $derived(viewFor(game));
	const pick = (slot: string) => pickedSkin(game, slot);
	/** A guest's own view of a room slot, or null for the host's pick. */
	const viewing = (slot: string) => skinById(view[slot] ?? '') ?? null;
	/** What this browser sees in each slot. */
	const shown = (sl: SlotDef): Skin =>
		sl.scope === 'room' && !creator ? (viewing(sl.id) ?? pick(sl.id)) : pick(sl.id);
	const hostsSlot = (sl: SlotDef) => sl.scope === 'seat' || creator;
</script>

{#if hasChoices}
	<button
		class="panel flex w-full items-center gap-3 p-2.5 pr-4 text-left transition hover:border-line-strong"
		onclick={() => (open = true)}
		disabled={locked}
	>
		<span class="flex shrink-0 gap-1.5">
			{#each slots as sl (sl.id)}
				<SkinSwatch skin={shown(sl)} {seat} class="h-11 w-14" />
			{/each}
		</span>
		<span class="min-w-0 flex-1">
			<span class="block font-medium">{creator ? 'Table and your look' : 'Your look'}</span>
			<span class="block truncate text-sm text-ink-soft">
				{[...new Set(slots.map((sl) => shown(sl).name))].join(' · ')}
			</span>
		</span>
		<Icon name="arrow-right" size={18} class="shrink-0 text-ink-soft" />
	</button>

	<Sheet
		bind:open
		title={creator ? 'Table and your look' : 'Your look'}
		variant="center"
		class="look-sheet"
		lead={creator
			? 'You’re hosting: everyone plays on the table you pick.'
			: 'The host picks the table. You can see it in your own style; only you see that.'}
	>
		<div class="grid items-start gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
			<LookPreview
				{game}
				skins={slots.map(shown)}
				{seat}
				class="aspect-[16/9] md:sticky md:top-0 md:aspect-[8/5]"
			/>

			<div class="space-y-7">
				{#each slots as sl (sl.id)}
					{@const room = sl.scope === 'room'}
					<SlotStyles
						{game}
						slot={sl}
						{seat}
						{owned}
						{store}
						{prices}
						note={!room ? 'Everyone sees yours' : creator ? 'Everyone sees it' : 'Only you see it'}
						isOn={(s) => (hostsSlot(sl) ? pick(sl.id).id === s.id : viewing(sl.id)?.id === s.id)}
						onpick={(s) =>
							hostsSlot(sl) ? choose(game, sl.id, s.id) : chooseView(game, sl.id, s.id)}
					>
						{#snippet lead()}
							{#if !hostsSlot(sl)}
								<li>
									<button
										class="host-pick"
										class:on={!viewing(sl.id)}
										aria-pressed={!viewing(sl.id)}
										onclick={() => chooseView(game, sl.id, null)}
									>
										<span class="grid aspect-[4/3] place-items-center rounded-md bg-surface-2">
											<Icon name="users" size={26} class="text-ink-soft" />
										</span>
										<span class="mt-2 block px-1 font-medium">The host’s pick</span>
									</button>
								</li>
							{/if}
						{/snippet}
					</SlotStyles>
				{/each}
			</div>
		</div>

		{#snippet footer()}
			<div class="flex gap-2">
				{#if store}
					<a class="btn-secondary flex-1" href={store}>
						<Icon name="palette" size={18} /> More looks in the shop
					</a>
				{/if}
				<button class="btn-primary flex-1" onclick={() => (open = false)}>Done</button>
			</div>
		{/snippet}
	</Sheet>
{/if}

<style>
	:global(dialog.sheet.look-sheet) {
		width: min(calc(100vw - 2rem), 60rem);
	}
	.host-pick {
		display: block;
		width: 100%;
		padding: 0.5rem;
		border-radius: 0.5rem;
		border: 2px dashed var(--line-strong);
		text-align: left;
	}
	.host-pick.on {
		border: 2px solid var(--rule);
		background: var(--ochre-soft);
		box-shadow: 3px 3px 0 var(--shadow-ink);
	}
</style>
