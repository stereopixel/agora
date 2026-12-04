<!--
	The profile's Looks tab: every game's looks in one place. Pick a game, see its table dressed in
	the preview, and tap a skin in each slot. Free skins are everyone's; while sales are off they're
	all that shows, and when they're on, owned ones are pickable and the rest point to the store.
	The choice is the same one the lobby's "Your look" makes (kept in this browser).
-->
<script lang="ts">
	import Icon from '#lib/design/Icon.svelte';
	import LookPreview from '#lib/design/LookPreview.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import SkinSwatch from '#lib/design/SkinSwatch.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import { SLOTS, skinById, skinsFor } from '#lib/skins/catalog.js';
	import { choose, lookFor } from '#lib/skins/look.svelte.js';
	import { owns } from '#lib/skins/resolve.js';

	interface Props {
		games: { id: GameId; name: string }[];
		/** The game shown first. */
		game?: GameId;
		/** Items this browser's account owns. */
		owned?: string[];
		/** Where to buy more, or null while sales are off. */
		store?: string | null;
	}
	let { games, game: initial, owned = [], store = null }: Props = $props();

	let picked = $state<GameId | null>(null);
	const game = $derived(picked ?? initial ?? games[0]!.id);
	const chosen = $derived(lookFor(game));
	const current = (slot: string) => skinById(chosen[slot] ?? '') ?? skinsFor(game, slot)[0]!;
	const slots = $derived(SLOTS[game]);
	/** Sales off: free only. On: everything, the unowned ones as "in the store". */
	const shown = (slot: string) => skinsFor(game, slot).filter((s) => store || s.free);
</script>

<p class="max-w-xl text-ink-soft">
	Pick how your cards and pieces look. Everyone at the table sees them; the table itself shows the
	look of whoever opened it.
</p>

<Segmented
	class="mt-5 max-w-md"
	options={games.map((g) => ({ value: g.id, label: g.name }))}
	value={game}
	label="Game"
	onchange={(v) => (picked = v as GameId)}
/>

<div class="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
	<div class="lg:sticky lg:top-6">
		<LookPreview {game} skins={slots.map((sl) => current(sl.id))} class="aspect-[3/2] w-full" />
		<p class="mt-3 text-sm text-ink-soft">
			{slots.map((sl) => current(sl.id).name).join(' · ')}
		</p>
	</div>

	<div class="space-y-8">
		{#each slots as sl (sl.id)}
			{@const on = current(sl.id).id}
			<section aria-labelledby="slot-{sl.id}">
				<div class="flex items-baseline justify-between gap-3">
					<h2 id="slot-{sl.id}" class="text-lg font-semibold">{sl.label}</h2>
					<span class="tag">{sl.scope === 'room' ? 'Tables you open' : 'Yours'}</span>
				</div>
				<p class="mt-1 text-sm text-ink-soft">{sl.hint}.</p>
				<ul class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
					{#each shown(sl.id) as s (s.id)}
						{@const have = owns(s, owned)}
						<li>
							{#if have}
								<button
									class="panel w-full p-2 text-left transition hover:border-line-strong {on === s.id
										? 'border-accent ring-2 ring-accent'
										: ''}"
									aria-pressed={on === s.id}
									onclick={() => choose(game, sl.id, s.id)}
								>
									<SkinSwatch skin={s} class="h-20" />
									<span class="mt-2 flex items-center gap-1 px-1 font-medium">
										<span class="truncate">{s.name}</span>
										{#if on === s.id}<Icon name="check" size={14} class="text-accent" />{/if}
									</span>
								</button>
							{:else}
								<a
									class="panel block w-full p-2 opacity-80 transition hover:border-line-strong"
									href={store ?? '#'}
								>
									<SkinSwatch skin={s} class="h-20" />
									<span class="mt-2 flex items-center justify-between gap-1 px-1 font-medium">
										<span class="truncate">{s.name}</span>
										<Icon name="lock" size={14} class="text-ink-soft" />
									</span>
								</a>
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/each}
		{#if store}
			<a class="btn-secondary w-full" href={store}>
				<Icon name="palette" size={18} /> More looks in the store
			</a>
		{/if}
	</div>
</div>
