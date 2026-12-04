<!--
	Ashfleet's choices that aren't on the board, in a small chooser over the hand: what a selected
	guard does, whom to take from, which good to name, the Augury's dice, a Wharf's offers, and
	every answer the table waits on you for (a deck, a card to put back, cards to give).
-->
<script lang="ts">
	import Die from '../Die.svelte';
	import SeatMark from '#lib/design/SeatMark.svelte';
	import {
		PROGRESS_NAMES,
		PROGRESS_TEXT,
		RANK_NAMES,
		TRACK_NAMES,
		TRACKS,
		goodOfId,
		progressOfId
	} from '#lib/engine/ashfleet.js';
	import { PROGRESS_TRACK } from './tracks.js';
	import {
		GOOD_NAMES,
		pickCards,
		total,
		type Action,
		type Counts,
		type PrivateView,
		type PublicView
	} from '#lib/engine/emberholm.js';
	import Resource from '../Resource.svelte';
	import ResourcePicker from '../ResourcePicker.svelte';
	import type { AshUi } from './controller.svelte.js';

	interface Props {
		ui: AshUi;
		pub: PublicView;
		priv: PrivateView;
		me: number;
		have: Counts;
		busy: boolean;
		send: (a: Action) => void;
		name: (seat: number) => string;
	}
	let { ui, pub, priv, me, have, busy, send, name }: Props = $props();
	const view = $derived(pub.ashfleet!);
	const ask = $derived(ui.ask);
	const owed = $derived(view.players[me]?.owed ?? 0);

	/** Goods picked to give (gift, halve, owe). */
	let picked = $state<number[]>([0, 0, 0, 0, 0, 0, 0, 0]);
	let grabbed = $state<number[]>([]);
	$effect(() => {
		// A new question starts afresh.
		void ask;
		picked = [0, 0, 0, 0, 0, 0, 0, 0];
		grabbed = [];
	});
	/** The goods this answer may give. */
	const allowed = $derived(ask?.type === 'owe' ? ask.goods : [0, 1, 2, 3, 4, 5, 6, 7]);
	/** Owe: the honest amount is what you hold of it, up to what's owed. */
	const need = $derived(
		ask?.type === 'owe'
			? Math.min(
					owed,
					allowed.reduce((n, g) => n + (have[g] ?? 0), 0)
				)
			: owed
	);
	function give() {
		const cards = pickCards(priv.hand, picked);
		if (cards) send({ type: 'ash', act: { type: 'give', cards } });
	}
	const shown = $derived(ui.mine?.shown ?? []);
	const grabCount = $derived(ask?.type === 'broker' ? Math.min(owed, shown.length) : 1);

	/** Your own goods, so you choose against what you hold (this chooser covers your hand). */
	const ALL_GOODS = [0, 1, 2, 3, 4, 5, 6, 7];
	const holding = $derived(ALL_GOODS.some((g) => (have[g] ?? 0) > 0));

	const ash = (act: Extract<Action, { type: 'ash' }>['act']) => send({ type: 'ash', act });
	const choice = $derived(ui.choice);
	const rivals = $derived(
		[...Array(pub.seats).keys()].filter((s) => s !== me && pub.players[s].cards > 0)
	);
</script>

{#snippet goods(list: number[], onpick: (g: number) => void, disabled: (g: number) => boolean)}
	<div class="flex flex-wrap justify-center gap-1.5">
		{#each list as g (g)}
			<button
				class="res-btn"
				aria-label={GOOD_NAMES[g]}
				disabled={busy || disabled(g)}
				onclick={() => onpick(g)}
			>
				<Resource resource={g} size="md" faint={disabled(g)} />
			</button>
		{/each}
	</div>
{/snippet}

{#snippet youHold()}
	<div class="flex flex-wrap items-center justify-center gap-1.5 text-xs text-ink-soft">
		<span>You hold</span>
		{#if holding}
			{#each ALL_GOODS as g (g)}
				{#if (have[g] ?? 0) > 0}
					<Resource resource={g} size="sm" count={have[g]} />
				{/if}
			{/each}
		{:else}
			<span>nothing</span>
		{/if}
	</div>
{/snippet}

<div class="chooser">
	{#if ask?.type === 'defend'}
		<p class="text-sm font-medium">The island held, tied for strongest: draw from which deck?</p>
		<div class="flex flex-wrap justify-center gap-2">
			{#each TRACKS as t, i (t)}
				<button
					class="btn-secondary h-11"
					disabled={busy || view.decks[i] === 0}
					onclick={() => ash({ type: 'pick', track: t })}
				>
					{TRACK_NAMES[t]} · {view.decks[i]} left
				</button>
			{/each}
		</div>
	{:else if ask?.type === 'overflow'}
		<p class="text-sm font-medium">Over the limit: put a progress card back</p>
		<ul class="w-full space-y-1.5">
			{#each ui.mine?.held ?? [] as h (h.card)}
				<li>
					<button
						class="pick"
						style="--c: var(--ash-{h.kind ? PROGRESS_TRACK[h.kind] : 'science'})"
						disabled={busy}
						onclick={() => ash({ type: 'drop', card: h.card })}
					>
						<span class="block text-sm font-semibold">{h.kind ? PROGRESS_NAMES[h.kind] : '?'}</span>
						{#if h.kind}
							<span class="block text-xs leading-snug text-ink-soft">{PROGRESS_TEXT[h.kind]}</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{:else if ask?.type === 'cistern'}
		<p class="text-sm font-medium">Cistern: the roll gave you nothing. Take a resource</p>
		{@render youHold()}
		{@render goods(
			[0, 1, 2, 3, 4],
			(g) => ash({ type: 'take', good: g }),
			(g) => pub.bank[g] === 0
		)}
	{:else if ask?.type === 'gift' || ask?.type === 'halve' || ask?.type === 'owe'}
		<p class="text-sm font-medium">
			{ask.type === 'halve'
				? `Arsonist: discard ${need}`
				: ask.type === 'gift'
					? `Alliance: give ${name(ask.by)} ${need}`
					: need === 0
						? `${name(ask.by)} asks for ${allowed.map((g) => GOOD_NAMES[g].toLowerCase()).join(' or ')}: you have none`
						: `Give ${name(ask.by)} ${need} ${allowed.length === 1 ? GOOD_NAMES[allowed[0]].toLowerCase() : 'of your commodities'}`}
		</p>
		<ResourcePicker
			goods={allowed.filter((g) => (have[g] ?? 0) > 0)}
			value={picked}
			onchange={(next) => (picked = next)}
			max={have}
			cap={need}
			{have}
			tone="out"
			cols={4}
			label="Cards to give"
			{busy}
			bare={need === 0}
		>
			{#snippet confirm()}
				<button class="btn-accent h-11" disabled={busy || total(picked) !== need} onclick={give}>
					{need === 0 ? 'Show I have none' : ask.type === 'halve' ? 'Discard' : 'Give'}
				</button>
			{/snippet}
		</ResourcePicker>
	{:else if ask?.type === 'inform'}
		<p class="text-sm font-medium">Informer: take one of {name(ask.from)}'s cards</p>
		{@render youHold()}
		<ul class="w-full space-y-1.5">
			{#each shown as c (c.card)}
				{@const k = c.id === null ? null : progressOfId(c.id)}
				<li>
					<button
						class="pick"
						style="--c: var(--ash-{k ? PROGRESS_TRACK[k] : 'science'})"
						disabled={busy}
						onclick={() => ash({ type: 'grab', cards: [c.card] })}
					>
						<span class="block text-sm font-semibold">{k ? PROGRESS_NAMES[k] : 'A card'}</span>
						{#if k}
							<span class="block text-xs leading-snug text-ink-soft">{PROGRESS_TEXT[k]}</span>
						{/if}
					</button>
				</li>
			{/each}
		</ul>
	{:else if ask?.type === 'broker'}
		<p class="text-sm font-medium">Broker: take {grabCount} of {name(ask.from)}'s cards</p>
		{@render youHold()}
		<div class="flex flex-wrap justify-center gap-1.5">
			{#each shown as c (c.card)}
				{@const g = c.id === null ? null : goodOfId(c.id)}
				<button
					class="res-btn"
					class:on={grabbed.includes(c.card)}
					aria-pressed={grabbed.includes(c.card)}
					aria-label={g === null ? 'A card' : GOOD_NAMES[g]}
					disabled={busy}
					onclick={() =>
						(grabbed = grabbed.includes(c.card)
							? grabbed.filter((x) => x !== c.card)
							: grabbed.length < grabCount
								? [...grabbed, c.card]
								: grabbed)}
				>
					{#if g !== null}<Resource resource={g} size="md" />{/if}
				</button>
			{/each}
		</div>
		<button
			class="btn-accent h-11"
			disabled={busy || grabbed.length !== grabCount}
			onclick={() => ash({ type: 'grab', cards: grabbed })}
		>
			Take them
		</button>
	{:else if ask?.type === 'recruit'}
		<p class="text-sm font-medium">
			Turncoat: tap a corner for your {RANK_NAMES[ask.rank].toLowerCase()}, or let it go
		</p>
		<button
			class="btn-ghost h-11"
			disabled={busy}
			onclick={() => ash({ type: 'recruit', corner: null })}
		>
			Place none
		</button>
	{:else if choice?.kind === 'victim'}
		<p class="text-sm font-medium">Take a card from</p>
		<div class="flex flex-wrap justify-center gap-2">
			{#each choice.victims as v (v)}
				<button
					class="btn-secondary h-11"
					disabled={busy}
					onclick={() => {
						const c = choice;
						ui.clear();
						ash({ type: 'chase', corner: c.corner, hex: c.hex, victim: v });
					}}
				>
					<SeatMark seat={v} size={12} />{name(v)} · {pub.players[v].cards} cards
				</button>
			{/each}
		</div>
	{:else if choice?.kind === 'seat'}
		<p class="text-sm font-medium">{PROGRESS_NAMES[choice.use]}: whom?</p>
		<div class="flex flex-wrap justify-center gap-2">
			{#each choice.seats as s (s)}
				<button
					class="btn-secondary h-11"
					disabled={busy}
					onclick={() => ui.useCard(choice.card, choice.use, [], s)}
				>
					<SeatMark seat={s} size={12} />{name(s)}
				</button>
			{/each}
			<button class="btn-ghost h-11" onclick={() => ui.clear()}>Cancel</button>
		</div>
	{:else if choice?.kind === 'good'}
		<p class="text-sm font-medium">
			{PROGRESS_NAMES[choice.use]}: {choice.use === 'convoy' ? 'which good, 2 for 1?' : 'name one'}
		</p>
		{@render goods(
			choice.goods,
			(g) => ui.useCard(choice.card, choice.use, [g]),
			() => false
		)}
		<button class="btn-ghost h-11" onclick={() => ui.clear()}>Cancel</button>
	{:else if choice?.kind === 'dice'}
		<p class="text-sm font-medium">
			Augury: choose the {choice.picks.length ? 'red' : 'yellow'} die
			{#if choice.picks.length}<span class="text-ink-soft">(yellow {choice.picks[0]})</span>{/if}
		</p>
		<div class="flex flex-wrap justify-center gap-1.5">
			{#each [1, 2, 3, 4, 5, 6] as n (n)}
				<button
					class="btn-ghost h-11 w-11 px-0"
					style="--die-size: 2.25rem"
					aria-label="{choice.picks.length ? 'Red' : 'Yellow'} {n}"
					disabled={busy}
					onclick={() => {
						const c = choice;
						if (c.picks.length) ui.useCard(c.card, 'augury', [c.picks[0], n]);
						else ui.choice = { ...c, picks: [n] };
					}}
				>
					<Die {n} tone={choice.picks.length ? 'red' : 'yellow'} />
				</button>
			{/each}
		</div>
		<button class="btn-ghost h-11" onclick={() => ui.clear()}>Cancel</button>
	{:else if choice?.kind === 'wharf'}
		<p class="text-sm font-medium">Wharf: offer each rival a resource for a commodity</p>
		<ul class="w-full space-y-1.5">
			{#each rivals as s (s)}
				<li class="flex items-center gap-2">
					<span class="flex w-24 items-center gap-1 truncate text-sm">
						<SeatMark seat={s} size={10} />{name(s)}
					</span>
					<span class="flex flex-1 flex-wrap gap-1">
						{#each [0, 1, 2, 3, 4] as g (g)}
							{@const on = choice.offers[s] === g}
							{@const spent = Object.entries(choice.offers).filter(
								([k, v]) => v === g && Number(k) !== s
							).length}
							<button
								class="res-btn small"
								class:on
								aria-pressed={on}
								aria-label="Offer {name(s)} {GOOD_NAMES[g].toLowerCase()}"
								disabled={busy || (!on && (have[g] ?? 0) <= spent)}
								onclick={() => {
									const c = choice;
									ui.choice = { ...c, offers: { ...c.offers, [s]: on ? null : g } };
								}}
							>
								<Resource resource={g} size="sm" faint={(have[g] ?? 0) <= spent && !on} />
							</button>
						{/each}
					</span>
				</li>
			{/each}
		</ul>
		<div class="flex gap-2">
			<button
				class="btn-accent h-11"
				disabled={busy || !Object.values(choice.offers).some((v) => v !== null)}
				onclick={() => ui.sendWharf(choice.card, choice.offers)}
			>
				Offer
			</button>
			<button class="btn-ghost h-11" onclick={() => ui.clear()}>Cancel</button>
		</div>
	{/if}
</div>

<style>
	/* in your mat, in the place of your hand and actions: no card of its own */
	.chooser {
		display: flex;
		width: 100%;
		max-width: 30rem;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
	}
	.res-btn {
		position: relative;
		display: inline-grid;
		min-width: 2.75rem;
		min-height: 2.75rem;
		place-items: center;
		border-radius: 0.6rem;
		padding: 0.15rem;
	}
	.res-btn.on {
		box-shadow: 0 0 0 2px var(--accent);
	}
	.res-btn.small {
		min-width: 2.25rem;
		min-height: 2.75rem;
	}
	/* a progress card to choose: its name and what it does, on its track's colour */
	.pick {
		display: block;
		width: 100%;
		border-radius: 0.875rem;
		border: 1px solid var(--line);
		border-left: 4px solid var(--c);
		background: var(--surface);
		padding: 0.5rem 0.7rem;
		text-align: left;
		min-height: 2.75rem;
	}
	.pick:disabled {
		opacity: 0.6;
	}
</style>
