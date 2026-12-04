<!--
	"Your look" for a game: a button that opens a sheet with this game's slots. Seat slots
	(card backs, pieces) are always yours to pick; room slots (the table, the board) only for the
	table's creator, since everyone sees theirs. Free skins and the ones you own are offered.
	The choice is kept in this browser and goes into your seat's `Join` when the game starts.
-->
<script lang="ts">
	import Icon from './Icon.svelte';
	import Sheet from './Sheet.svelte';
	import SkinSwatch from './SkinSwatch.svelte';
	import type { GameId } from '#lib/engine/index.js';
	import { SLOTS, skinById, skinsFor } from '#lib/skins/catalog.js';
	import { choose, lookFor } from '#lib/skins/look.svelte.js';
	import { owns } from '#lib/skins/resolve.js';

	interface Props {
		game: GameId;
		/** This browser's seat (pieces are shown in its colour). */
		seat: number;
		/** Whether this browser created the table (and so dresses it for everyone). */
		creator: boolean;
		/** Items this browser's account owns. */
		owned?: string[];
		/** Link to the store ("Get more looks"); null while sales are off. */
		store?: string | null;
		/** The game has started: the look is fixed for this table. */
		locked?: boolean;
	}
	let { game, seat, creator, owned = [], store = null, locked = false }: Props = $props();

	let open = $state(false);
	const slots = $derived(SLOTS[game].filter((sl) => sl.scope === 'seat' || creator));
	const chosen = $derived(lookFor(game));
	const current = (slot: string) => skinById(chosen[slot] ?? '') ?? skinsFor(game, slot)[0]!;
	const offered = (slot: string) => skinsFor(game, slot).filter((s) => owns(s, owned));
</script>

<button
	class="panel flex w-full items-center gap-3 p-2.5 pr-4 text-left transition hover:border-line-strong"
	onclick={() => (open = true)}
	disabled={locked}
>
	<span class="flex shrink-0 gap-1.5">
		{#each slots as sl (sl.id)}
			<SkinSwatch skin={current(sl.id)} {seat} class="h-11 w-14" />
		{/each}
	</span>
	<span class="min-w-0 flex-1">
		<span class="block font-medium">Your look</span>
		<span class="block truncate text-sm text-ink-soft">
			{slots.map((sl) => current(sl.id).name).join(' · ')}
		</span>
	</span>
	<Icon name="arrow-right" size={18} class="shrink-0 text-ink-soft" />
</button>

<Sheet bind:open title="Your look" variant="side" lead="Everyone at the table sees it.">
	<div class="space-y-7">
		{#each slots as sl (sl.id)}
			{@const on = current(sl.id).id}
			<fieldset>
				<legend class="label mb-1">{sl.label}</legend>
				<p class="mb-3 text-sm text-ink-soft">
					{sl.hint}.{sl.scope === 'room' ? ' You opened this table, so it’s yours to pick.' : ''}
				</p>
				<ul class="grid grid-cols-2 gap-3">
					{#each offered(sl.id) as s (s.id)}
						<li>
							<button
								class="panel w-full p-2 text-left transition hover:border-line-strong {on === s.id
									? 'border-accent ring-2 ring-accent'
									: ''}"
								aria-pressed={on === s.id}
								onclick={() => choose(game, sl.id, s.id)}
							>
								<SkinSwatch skin={s} {seat} class="h-20" />
								<span class="mt-2 flex items-center gap-1 px-1 font-medium">
									{s.name}
									{#if on === s.id}<Icon name="check" size={14} class="text-accent" />{/if}
								</span>
							</button>
						</li>
					{/each}
				</ul>
			</fieldset>
		{/each}
		{#if store}
			<a class="btn-secondary w-full" href={store}>Get more looks</a>
		{/if}
	</div>
</Sheet>
