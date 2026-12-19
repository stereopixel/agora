<!--
	A game's rules as a page (`/rules?game=…`): the box lid, then the reader, then a way to play.
	A game with expansions gets a tab per expansion (`&expansion=…`), and one per combo of
	expansions played together (`GameInfo.combos`): each page covers what it changes, and hosting
	from it opens the host sheet with its expansions on. Pure view: the route loads the rules
	component.
-->
<script lang="ts">
	import type { Component } from 'svelte';
	import type { GameCombo, GameExpansion, GameId } from '#lib/engine/index.js';
	import { goto } from '$app/navigation';
	import ModeTag from '#lib/design/ModeTag.svelte';
	import Segmented from '#lib/design/Segmented.svelte';
	import AppHeader from '#lib/design/AppHeader.svelte';
	import GameCover from '#lib/design/GameCover.svelte';
	import Icon from '#lib/design/Icon.svelte';
	import Rulebook from '#lib/design/Rulebook.svelte';
	import { hasTutorial } from '#lib/tutorial/registry.js';
	import SiteFooter from '#lib/design/SiteFooter.svelte';

	interface Props {
		game: {
			id: GameId;
			name: string;
			blurb: string;
			expansions?: GameExpansion[];
			combos?: GameCombo[];
		};
		/** The expansion or combo shown (its id), or null for the base game. */
		expansion?: string | null;
		reference?: Component<Record<string, unknown>> | null;
		rules: Component<Record<string, unknown>> | null;
		home?: string;
	}
	let {
		game,
		expansion: shown = null,
		reference: ReferenceBody = null,
		rules: RulesBody,
		home = '/'
	}: Props = $props();
	/** What the page shows: one expansion (its `ids` just itself), or a combo. */
	const expansion = $derived(
		game.expansions
			?.filter((x) => x.id === shown)
			.map((x) => ({ id: x.id, ids: [x.id], name: x.name, blurb: x.blurb }))[0] ??
			game.combos?.find((c) => c.id === shown) ??
			null
	);
	const combo = $derived((expansion?.ids.length ?? 0) > 1);
	const tabs = $derived([
		{ value: 'base', label: 'Base game' },
		...(game.expansions ?? []).map((x) => ({ value: x.id, label: x.name })),
		...(game.combos ?? []).map((c) => ({ value: c.id, label: 'Together' }))
	]);
	const host = $derived(expansion?.ids.map((id) => `&expansion=${id}`).join('') ?? '');
	const practice = $derived(expansion?.ids.map((id) => `&${id}=true`).join('') ?? '');
	let bookPage = $state('play');
	const refProps = $derived.by<Record<string, unknown>>(() => {
		if (game.id !== 'emberholm' || !expansion) return {};
		return {
			ash: expansion.ids.includes('ashfleet'),
			tide: expansion.ids.includes('tidewild') ? 'newShores' : null
		};
	});
</script>

<AppHeader {home} />
<main class="mx-auto w-full max-w-5xl px-4 pb-12 sm:px-8">
	<div class="panel overflow-hidden">
		<GameCover game={game.id} class="h-36 w-full sm:h-44" />
	</div>
	<div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
		<div class="min-w-0 flex-1">
			{#if expansion}
				<p class="mb-1 flex items-center gap-2 font-semibold">
					{game.name}
					{#each expansion.ids as id (id)}
						<ModeTag name={game.expansions?.find((x) => x.id === id)?.name ?? id} />
					{/each}
				</p>
			{/if}
			<p class="text-lg text-ink-soft">{expansion ? expansion.blurb : game.blurb}</p>
		</div>
		<div class="flex flex-wrap gap-2.5">
			<a class="btn-primary" href="/?host={game.id}{host}">
				<Icon name="plus" size={18} /> Host a table
			</a>
			<a class="btn-secondary" href="/room?practice=1&game={game.id}{practice}">
				<Icon name="bot" size={18} /> Practice
			</a>
			{#if !expansion && hasTutorial(game.id)}
				<a class="btn-secondary" href="/tutorial?game={game.id}">
					<Icon name="book" size={18} /> Play tutorial
				</a>
			{/if}
		</div>
	</div>
	{#if tabs.length > 1}
		<div class="mt-6">
			<Segmented
				options={tabs}
				value={expansion?.id ?? 'base'}
				kind="tabs"
				label="Rules"
				onchange={(v) =>
					goto(`/rules?game=${game.id}${v === 'base' ? '' : `&expansion=${v}`}`, {
						replaceState: true
					})}
			/>
			{#if combo && expansion}
				<p class="mt-3 text-sm text-ink-soft">
					With {expansion.name.replace(' + ', ' and ')} both on, every rule of each applies, except where
					this page says otherwise.
				</p>
			{:else if expansion}
				<p class="mt-3 text-sm text-ink-soft">
					{expansion.name} is an expansion: it plays with every rule of the base game except where this
					page says otherwise.
				</p>
			{/if}
		</div>
	{/if}
	<div class="mt-6">
		{#snippet playBody()}
			{#if ReferenceBody}<ReferenceBody {...refProps} />{:else}<p class="text-ink-soft">
					Loading…
				</p>{/if}
		{/snippet}
		{#snippet learnBody()}
			{#if RulesBody}<RulesBody />{:else}<p class="text-ink-soft">Loading…</p>{/if}
		{/snippet}
		<Rulebook
			inline
			bind:page={bookPage}
			game={expansion ? `${game.name} · ${expansion.name}` : game.name}
			pages={ReferenceBody
				? [
						{ id: 'play', label: 'Play', body: playBody },
						{ id: 'learn', label: 'Learn', body: learnBody }
					]
				: []}
		>
			{@render learnBody()}
		</Rulebook>
	</div>
</main>
<footer class="mx-auto w-full max-w-5xl px-4 sm:px-8">
	<SiteFooter class="border-t border-line py-6" />
</footer>
