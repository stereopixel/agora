<script lang="ts">
	import type { Component } from 'svelte';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { gameInfo, games } from '#lib/engine/index.js';
	import { GAME_REFERENCES, rulesFor } from '#lib/games/rules.js';
	import Rules from '#lib/screens/Rules.svelte';

	const game = $derived(gameInfo(page.url.searchParams.get('game') ?? '') ?? games()[0]);
	/** `?expansion=`: one of the game's expansions or combos; the base game otherwise. */
	const expansion = $derived(
		[...(game.expansions ?? []), ...(game.combos ?? [])].find(
			(x) => x.id === page.url.searchParams.get('expansion')
		) ?? null
	);
	/** Without a game there is nothing to explain: the shelf has every game's rules. */
	onMount(() => {
		if (!gameInfo(page.url.searchParams.get('game') ?? ''))
			void goto('/#games', { replaceState: true });
	});
	let body = $state<Component<Record<string, unknown>> | null>(null);
	let reference = $state<Component<Record<string, unknown>> | null>(null);
	$effect(() => {
		const id = game.id;
		reference = null;
		GAME_REFERENCES[id]().then((c) => {
			if (game.id === id) reference = c;
		});
	});
	$effect(() => {
		const key = `${game.id}/${expansion?.id ?? ''}`;
		body = null;
		rulesFor(game.id, expansion?.id)().then((c) => {
			if (`${game.id}/${expansion?.id ?? ''}` === key) body = c;
		});
	});
</script>

<svelte:head>
	<title>How to play {game.name}{expansion ? ` · ${expansion.name}` : ''} · Agora</title>
</svelte:head>

<Rules {game} expansion={expansion?.id ?? null} {reference} rules={body} />
