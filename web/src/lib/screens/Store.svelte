<!--
	The store: per game, themed packs first, then single skins per slot, each tried on a live
	preview before buying. Everything here is cosmetic. What's for sale and its price come from
	the merchant's catalog (`offers`); a skin or pack this build doesn't know never shows, and
	neither does a paid one nobody sells.
-->
<script lang="ts" module>
	/** Something the merchant sells: a skin id or a pack id, and its price. */
	export interface Offer {
		item: string;
		productId: string;
		/** Minor units. */
		price: number;
		currency: string;
	}
</script>

<script lang="ts">
	import Card from '#lib/design/Card.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import SeatChip from '#lib/design/SeatChip.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import SkinSwatch from '#lib/design/SkinSwatch.svelte';
	import { games, type GameId } from '#lib/engine/index.js';
	import {
		PACKS,
		SLOTS,
		defaultSkin,
		price,
		skinById,
		skinStyle,
		skinsFor,
		type Pack,
		type Skin
	} from '#lib/skins/catalog.js';
	import { owns } from '#lib/skins/resolve.js';

	interface Props {
		offers: Offer[];
		/** Item ids this account owns. */
		owned: string[];
		signedIn: boolean;
		/** Sends the buyer to checkout for one offer. */
		onBuy: (offer: Offer) => void;
		/** A checkout is being opened. */
		busy?: boolean;
		/** The game shown first. */
		game?: GameId;
	}
	let {
		offers,
		owned,
		signedIn,
		onBuy,
		busy = false,
		game = $bindable('hearts')
	}: Props = $props();

	const offerFor = (item: string) => offers.find((o) => o.item === item);
	const has = (s: Skin) => owns(s, owned);
	const packs = $derived(PACKS.filter((p) => p.game === game && offerFor(p.id)));
	const slots = $derived(SLOTS[game]);
	/** A slot's skins worth showing: free ones, and paid ones that are sold or already yours. */
	const shown = (slot: string) =>
		skinsFor(game, slot).filter((s) => s.free || has(s) || offerFor(s.id));
	const packSkins = (p: Pack) => p.skins.map(skinById).filter((s): s is Skin => !!s);
	const packOwned = (p: Pack) => packSkins(p).filter(has).length;

	/** What's on the preview: per slot, a skin; and what the buy button buys. */
	let trying = $state<Record<string, string>>({});
	let selected = $state<{ kind: 'skin' | 'pack'; id: string } | null>(null);
	$effect(() => {
		void game;
		trying = {};
		selected = null;
	});
	const tried = (slot: string) => skinById(trying[slot] ?? '') ?? defaultSkin(game, slot);
	const style = $derived(skinStyle(...slots.map((sl) => tried(sl.id))));

	function trySkin(s: Skin) {
		trying = { ...trying, [s.slot]: s.id };
		selected = { kind: 'skin', id: s.id };
	}
	function tryPack(p: Pack) {
		const next = { ...trying };
		for (const s of packSkins(p)) next[s.slot] = s.id;
		trying = next;
		selected = { kind: 'pack', id: p.id };
	}

	/** The buy button: what it buys, or null when the selection is free or already yours. */
	const buying = $derived.by(() => {
		if (!selected) return null;
		const offer = offerFor(selected.id);
		if (!offer) return null;
		if (selected.kind === 'pack') {
			const p = PACKS.find((x) => x.id === selected!.id)!;
			if (owned.includes(p.id) || packOwned(p) === p.skins.length) return null;
			return { offer, name: `${p.name} pack` };
		}
		const s = skinById(selected.id)!;
		return has(s) ? null : { offer, name: s.name };
	});
	const anyTrying = $derived(slots.some((sl) => !has(tried(sl.id))));
</script>

<main class="mx-auto w-full max-w-5xl px-4 pt-4 pb-16 sm:px-8">
	<p class="label">Store</p>
	<h1 class="mt-2 text-3xl font-semibold sm:text-4xl">Make the table yours</h1>
	<p class="mt-2 max-w-xl leading-relaxed text-ink-soft">
		Looks only, never an advantage. Everyone at your table sees what you own.
	</p>

	<Segmented
		class="mt-6 max-w-md"
		options={games().map((g) => ({ value: g.id, label: g.name }))}
		bind:value={game}
		kind="tabs"
		label="Game"
	/>

	<div class="mt-6 grid gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
		<!-- try-on -->
		<section class="md:sticky md:top-6 md:self-start" aria-label="Preview">
			<div class="relative aspect-[4/3] overflow-hidden rounded-3xl" {style}>
				{#if game === 'hearts'}
					<div class="table-surface absolute inset-0">
						<div
							class="absolute top-[7%] left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/25 py-1 pr-3 pl-1 text-sm"
						>
							<SeatChip seat={2} name="Basil" size="sm" /> Basil
						</div>
						<div class="absolute top-[30%] left-1/2 flex -translate-x-1/2">
							{#each { length: 5 } as _, i (i)}
								<span
									class="block w-8 sm:w-10"
									style="margin-left: {i ? '-1.3rem' : '0'}; transform: rotate({(i - 2) * 6}deg)"
								>
									<Card face={null} class="w-full" />
								</span>
							{/each}
						</div>
						<div class="absolute bottom-[8%] left-1/2 flex -translate-x-1/2 gap-2">
							<Card face={{ suit: 'spades', rank: 12 }} class="w-14 -rotate-6 sm:w-18" />
							<Card face={{ suit: 'hearts', rank: 14 }} class="w-14 sm:w-18" />
							<Card face={null} class="w-14 rotate-6 sm:w-18" />
						</div>
					</div>
				{:else}
					{@const room = slots.find((sl) => sl.scope === 'room')}
					{@const seat = slots.find((sl) => sl.scope === 'seat')}
					{#if room}<SkinSwatch skin={tried(room.id)} class="absolute inset-0 rounded-none" />{/if}
					{#if seat}
						<div class="absolute right-4 bottom-4 flex gap-2">
							{#each [0, 1, 3] as s (s)}
								<SkinSwatch
									skin={tried(seat.id)}
									seat={s}
									class="size-14 shadow-float sm:size-16"
								/>
							{/each}
						</div>
					{/if}
				{/if}
				<p
					class="absolute top-3 left-3 rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink shadow-float"
				>
					{anyTrying ? 'Trying on' : 'Yours'}
				</p>
			</div>
		</section>

		<section>
			{#if packs.length}
				<h2 class="label mb-3">Packs</h2>
				<ul class="space-y-3">
					{#each packs as p (p.id)}
						{@const n = packOwned(p)}
						{@const on = selected?.kind === 'pack' && selected.id === p.id}
						<li>
							<button
								class="panel flex w-full items-center gap-3 p-2.5 text-left transition hover:border-line-strong {on
									? 'border-accent ring-2 ring-accent'
									: ''}"
								aria-pressed={on}
								onclick={() => tryPack(p)}
							>
								<span class="flex shrink-0 gap-1.5">
									{#each packSkins(p) as s (s.id)}
										<SkinSwatch skin={s} class="h-14 w-16" />
									{/each}
								</span>
								<span class="min-w-0 flex-1">
									<span class="block font-medium">{p.name}</span>
									<span class="block text-sm leading-snug text-ink-soft">{p.blurb}</span>
									<span class="mt-0.5 flex items-center gap-1 text-sm">
										{#if n === p.skins.length || owned.includes(p.id)}
											<Icon name="check" size={14} /> Yours
										{:else}
											<span class="font-medium tabular-nums">
												{price(offerFor(p.id)!.price, offerFor(p.id)!.currency)}
											</span>
											{#if n}<span class="text-ink-soft">
													· you own {n} of {p.skins.length}
												</span>{/if}
										{/if}
									</span>
								</span>
							</button>
						</li>
					{/each}
				</ul>
			{/if}

			{#each slots as sl (sl.id)}
				<h2 class="label mt-8 mb-1">{sl.label}</h2>
				<p class="mb-3 text-sm text-ink-soft">
					{sl.hint}{sl.scope === 'room' ? ', on tables you open' : ''}.
				</p>
				<ul class="grid grid-cols-2 gap-3">
					{#each shown(sl.id) as s (s.id)}
						{@const on = tried(sl.id).id === s.id}
						{@const offer = offerFor(s.id)}
						<li>
							<button
								class="panel w-full p-2.5 text-left transition hover:border-line-strong {on
									? 'border-accent ring-2 ring-accent'
									: ''}"
								aria-pressed={on}
								onclick={() => trySkin(s)}
							>
								<SkinSwatch skin={s} class="h-24" />
								<p class="mt-2 px-1 font-medium">{s.name}</p>
								<p class="flex items-center gap-1 px-1 text-sm text-ink-soft">
									{#if has(s)}
										<Icon name="check" size={14} />
										{s.free ? 'Free' : 'Yours'}
									{:else if offer}
										{price(offer.price, offer.currency)}
									{/if}
								</p>
							</button>
						</li>
					{/each}
				</ul>
			{/each}

			{#if buying}
				<div
					class="sticky bottom-0 -mx-4 mt-6 border-t border-line bg-bg/90 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md md:static md:mx-0 md:border-0 md:bg-transparent md:p-0 md:backdrop-blur-none"
				>
					{#if signedIn}
						<button
							class="btn-primary btn-lg w-full"
							disabled={busy}
							onclick={() => onBuy(buying.offer)}
						>
							Buy {buying.name} · {price(buying.offer.price, buying.offer.currency)}
						</button>
						<p class="mt-2 text-center text-xs text-ink-soft">
							Paid through our merchant of record, who handles tax and receipts.
						</p>
					{:else}
						<a class="btn-primary btn-lg w-full" href="/account?next=/store">
							Sign in to buy {buying.name}
						</a>
						<p class="mt-2 text-center text-xs text-ink-soft">
							An account is only for buying. Playing never needs one.
						</p>
					{/if}
				</div>
			{/if}
		</section>
	</div>
</main>
