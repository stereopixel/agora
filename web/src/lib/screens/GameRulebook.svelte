<!--
	Shared overlay rulebook for any game outside a live table (landing page, lobby, invite): opens
	the exact same `Rulebook` dialog used in-game (`Play` quick reference + `Learn` full rules),
	loaded on demand with expansion tabs when a game has expansions.
-->
<script lang="ts">
	import type { Component } from 'svelte';
	import GameCover from '#lib/design/GameCover.svelte';
	import Rulebook from '#lib/design/Rulebook.svelte';
	import { gameInfo, type GameId } from '#lib/engine/index.js';
	import { GAME_REFERENCES, rulesFor } from '#lib/games/rules.js';

	interface Props {
		/** Shown while true. */
		open?: boolean;
		/** Which game to show. */
		game: GameId | null;
		/** Initial expansion or combo id (e.g. 'ashfleet'), or null for base game. */
		expansion?: string | null;
		/** Which tab opens first ('play' by default, or 'learn' when opened directly to an expansion). */
		initialPage?: 'play' | 'learn';
		onclose?: () => void;
	}
	let { open = $bindable(false), game, expansion = null, initialPage, onclose }: Props = $props();

	const info = $derived(game ? gameInfo(game) : null);

	let selected = $state<string | null>(null);
	let bookPage = $state<string>('play');
	let ReferenceBody = $state<Component<Record<string, unknown>> | null>(null);
	let RulesBody = $state<Component<Record<string, unknown>> | null>(null);

	// Sync initial expansion & page whenever the overlay opens for a game/expansion.
	$effect(() => {
		if (!open || !game) return;
		selected = expansion ?? null;
		bookPage = initialPage ?? (expansion ? 'learn' : 'play');
	});

	// Load the game's Play (Reference) component on demand.
	$effect(() => {
		if (!open || !game) return;
		const id = game;
		ReferenceBody = null;
		GAME_REFERENCES[id]().then((c) => {
			if (game === id) ReferenceBody = c;
		});
	});

	// Load the Learn (HowToPlay) component for the selected base/expansion/combo on demand.
	$effect(() => {
		if (!open || !game) return;
		const id = game;
		const exp = selected;
		const key = `${id}/${exp ?? ''}`;
		RulesBody = null;
		rulesFor(id, exp)().then((c) => {
			if (`${game}/${selected ?? ''}` === key) RulesBody = c;
		});
	});

	const activeExpansion = $derived.by(() => {
		if (!info || !selected) return null;
		const x = info.expansions?.find((e) => e.id === selected);
		if (x) return { id: x.id, ids: [x.id], name: x.name, blurb: x.blurb };
		return info.combos?.find((c) => c.id === selected) ?? null;
	});

	const expansionTabs = $derived.by(() => {
		if (!info?.expansions?.length) return [];
		return [
			{ id: null as string | null, label: 'Base game' },
			...info.expansions.map((x) => ({ id: x.id as string | null, label: x.name })),
			...(info.combos ?? []).map((c) => ({ id: c.id as string | null, label: 'Together' }))
		];
	});

	const bookTitle = $derived(
		info ? (activeExpansion ? `${info.name} · ${activeExpansion.name}` : info.name) : ''
	);

	const refProps = $derived.by<Record<string, unknown>>(() => {
		if (game !== 'emberholm' || !activeExpansion) return {};
		const ids = activeExpansion.ids;
		return {
			ash: ids.includes('ashfleet'),
			tide: ids.includes('tidewild') ? 'newShores' : null
		};
	});
</script>

{#if info}
	{#snippet crest()}
		<div class="cover-crest">
			<GameCover game={info.id} class="size-full" />
		</div>
	{/snippet}

	{#snippet playBody()}
		{#if ReferenceBody}
			<ReferenceBody {...refProps} />
		{:else}
			<p class="text-sm text-ink-soft">Loading quick reference…</p>
		{/if}
	{/snippet}

	{#snippet learnBody()}
		{#if activeExpansion}
			<p class="exp-note">
				{#if activeExpansion.ids.length > 1}
					With {activeExpansion.name.replace(' + ', ' and ')} both on, every rule of each applies, except
					where this page says otherwise.
				{:else}
					{activeExpansion.name} is an expansion: it plays with every rule of the base game except where
					this page says otherwise.
				{/if}
			</p>
		{/if}
		{#if RulesBody}
			<RulesBody />
		{:else}
			<p class="text-sm text-ink-soft">Loading rules…</p>
		{/if}
	{/snippet}

	{#snippet subbar()}
		<div class="exp-pills" role="group" aria-label="Rulebook edition">
			{#each expansionTabs as t (t.id ?? 'base')}
				<button
					type="button"
					class="exp-pill"
					class:on={selected === t.id}
					aria-pressed={selected === t.id}
					onclick={() => (selected = t.id)}
				>
					{t.label}
				</button>
			{/each}
		</div>
	{/snippet}

	<Rulebook
		bind:open
		bind:page={bookPage}
		game={bookTitle}
		kicker="How to play"
		{crest}
		subbar={expansionTabs.length > 1 ? subbar : undefined}
		pages={[
			{ id: 'play', label: 'Play', body: playBody },
			{ id: 'learn', label: 'Learn', body: learnBody }
		]}
		{onclose}
	/>
{/if}

<style>
	.cover-crest {
		width: 2.75rem;
		height: 2.75rem;
		overflow: hidden;
		border-radius: var(--plate-radius-sm);
		border: 1px solid var(--line);
	}
	.exp-pills {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.exp-pill {
		min-height: 2.25rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surface);
		padding: 0.25rem 0.85rem;
		font-size: 0.85rem;
		font-weight: 550;
		color: var(--ink-soft);
		cursor: pointer;
		transition:
			background 0.14s,
			border-color 0.14s,
			color 0.14s;
	}
	.exp-pill:hover {
		background: var(--surface-2);
		color: var(--ink);
	}
	.exp-pill.on {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--accent-ink);
	}
	.exp-pill:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: 1px;
	}
	.exp-note {
		margin-bottom: 1.15rem;
		border-left: 3px solid var(--accent);
		border-radius: 0 0.5rem 0.5rem 0;
		background: var(--surface-2);
		padding: 0.65rem 0.9rem;
		font-size: 0.9rem;
		line-height: 1.5;
		color: var(--ink-soft);
	}
</style>
