<script lang="ts">
	import { page } from '$app/state';
	import { untrack } from 'svelte';
	import { gameInfo, isGameId, loadGame, type GameId } from '#lib/engine/index.js';
	import { loadGameUi, type GameUi } from '#lib/games/registry.js';
	import { profile } from '#lib/profile/profile.svelte.js';
	import RoomProblem from '#lib/screens/RoomProblem.svelte';
	import { provideTutorial } from '#lib/tutorial/context.svelte.js';
	import { loadTutorial, tutorialsFor } from '#lib/tutorial/registry.js';
	import { TutorialSession } from '#lib/tutorial/session.svelte.js';
	import TutorialOverlay from '#lib/tutorial/TutorialOverlay.svelte';
	import TutorialPicker from '#lib/tutorial/TutorialPicker.svelte';

	const params = $derived(page.url.searchParams);
	const rawGame = $derived(params.get('game') ?? 'marchwall');
	const tutorialId = $derived(params.get('id'));
	const game = $derived<GameId | null>(isGameId(rawGame) ? rawGame : null);
	const info = $derived(game ? gameInfo(game) : undefined);
	const list = $derived(game ? tutorialsFor(game) : []);
	const showPicker = $derived(list.length > 1 && !tutorialId);
	const nextTutorial = $derived.by(() => {
		if (!session || list.length <= 1) return null;
		const idx = list.findIndex((t) => t.id === session!.def.id);
		return idx >= 0 && idx + 1 < list.length ? list[idx + 1] : null;
	});

	let ui = $state.raw<GameUi | null>(null);
	let session = $state.raw<TutorialSession<any, any, any, any> | null>(null);
	let error = $state<{ title: string; body: string } | null>(null);

	// Provide a stable context proxy that delegates to the active `session.bridge`.
	provideTutorial({
		get active() {
			return !!session;
		},
		get guard() {
			return session?.bridge.guard ?? null;
		},
		get interactive() {
			return session?.bridge.interactive ?? false;
		},
		get focus() {
			return session?.bridge.focus ?? null;
		},
		get target() {
			return session?.bridge.target ?? null;
		},
		reportDraft(draft: unknown) {
			session?.bridge.reportDraft(draft);
		},
		nudge(message?: string) {
			session?.bridge.nudge(message);
		},
		catchUp() {
			session?.bridge.catchUp?.();
		},
		reportStory(playing: boolean) {
			session?.bridge.reportStory?.(playing);
		}
	});

	$effect(() => {
		const g = game;
		const tid = tutorialId;
		const picking = showPicker;
		error = null;
		if (!g) {
			error = {
				title: 'Unknown game',
				body: `There is no tutorial for "${rawGame}".`
			};
			return;
		}
		if (picking) {
			session?.destroy();
			session = null;
			return;
		}
		let gone = false;
		untrack(async () => {
			try {
				const [loadedUi, , def] = await Promise.all([
					loadGameUi(g),
					loadGame(g),
					loadTutorial(g, tid)
				]);
				if (gone) return;
				if (!def) {
					error = {
						title: 'Tutorial coming soon',
						body: `${info?.name ?? g} doesn't have an interactive tutorial yet.`
					};
					return;
				}
				ui = loadedUi;
				session = new TutorialSession(def, profile.name || 'You');
			} catch (e) {
				if (gone) return;
				error = {
					title: "Couldn't load tutorial",
					body: String((e as Error)?.message ?? e)
				};
			}
		});
		return () => {
			gone = true;
			session?.destroy();
			session = null;
		};
	});

	const leave = () => {
		location.href = '/';
	};
	const noop = async () => {};
</script>

<svelte:head>
	<title>Tutorial: {info?.name ?? 'Game'} · Agora</title>
</svelte:head>

{#if error}
	<RoomProblem title={error.title} body={error.body} />
{:else if showPicker}
	<TutorialPicker gameName={info?.name ?? game ?? 'the game'} tutorials={list} />
{:else if ui && session}
	<div class="contents">
		<ui.Table
			rs={session.rs}
			act={session.act}
			{leave}
			voteStall={noop}
			practice={true}
			again={{ label: 'Replay tutorial', onclick: () => session?.restart() }}
		/>
		<TutorialOverlay
			{session}
			gameName={info?.name ?? game ?? 'the game'}
			{nextTutorial}
			hasMultiple={list.length > 1}
		/>
	</div>
{:else}
	<div class="grid h-dvh place-items-center bg-bg text-ink">
		<p class="text-sm font-medium opacity-75">Setting up tutorial…</p>
	</div>
{/if}
