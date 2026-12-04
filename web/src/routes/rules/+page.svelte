<script lang="ts">
	import type { Component } from 'svelte';
	import { page } from '$app/state';
	import { gameInfo, games } from '#lib/engine/index.js';
	import { rulesFor } from '#lib/games/rules.js';
	import Rules from '#lib/screens/Rules.svelte';

	const game = $derived(gameInfo(page.url.searchParams.get('game') ?? '') ?? games()[0]);
	/** `?expansion=`: one of the game's expansions or combos; the base game otherwise. */
	const expansion = $derived(
		[...(game.expansions ?? []), ...(game.combos ?? [])].find(
			(x) => x.id === page.url.searchParams.get('expansion')
		) ?? null
	);
	let body = $state<Component<Record<string, unknown>> | null>(null);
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

<Rules {game} expansion={expansion?.id ?? null} rules={body} />
