/**
 * Each game's "How to play" (Learn) and quick reference (Play), loaded on demand: the in-game
 * rulebook, the landing/lobby/invite overlay, and the `/rules` page all share them.
 */
import type { Component } from 'svelte';
import type { GameId } from '#lib/engine/index.js';

type Rules = Component<Record<string, unknown>>;

export const GAME_RULES: Record<GameId, () => Promise<Rules>> = {
	quayside: async () => (await import('./quayside/HowToPlay.svelte')).default as Rules,
	emberholm: async () => (await import('./emberholm/HowToPlay.svelte')).default as Rules,
	briarwood: async () => (await import('./briarwood/HowToPlay.svelte')).default as Rules,
	driftwake: async () => (await import('./driftwake/HowToPlay.svelte')).default as Rules,
	marchwall: async () => (await import('./marchwall/HowToPlay.svelte')).default as Rules,
	taproom: async () => (await import('./taproom/HowToPlay.svelte')).default as Rules,
	mainline: async () => (await import('./mainline/HowToPlay.svelte')).default as Rules,
	colossi: async () => (await import('./colossi/HowToPlay.svelte')).default as Rules,
	hedgerow: async () => (await import('./hedgerow/HowToPlay.svelte')).default as Rules
};

/** Each game's quick reference (the Rulebook's "Play" page), loaded on demand. */
export const GAME_REFERENCES: Record<GameId, () => Promise<Rules>> = {
	quayside: async () => (await import('./quayside/Reference.svelte')).default as Rules,
	emberholm: async () => (await import('./emberholm/Reference.svelte')).default as Rules,
	briarwood: async () => (await import('./briarwood/Reference.svelte')).default as Rules,
	driftwake: async () => (await import('./driftwake/Reference.svelte')).default as Rules,
	marchwall: async () => (await import('./marchwall/Reference.svelte')).default as Rules,
	taproom: async () => (await import('./taproom/Reference.svelte')).default as Rules,
	mainline: async () => (await import('./mainline/Reference.svelte')).default as Rules,
	colossi: async () => (await import('./colossi/Reference.svelte')).default as Rules,
	hedgerow: async () => (await import('./hedgerow/Reference.svelte')).default as Rules
};

/**
 * Each expansion's "How to play", by game and expansion id (`GameInfo.expansions`), and the rules
 * for expansions together by combo id (`GameInfo.combos`). Each covers only what it changes, the
 * way a printed expansion's rulebook does; the base rules stay in {@link GAME_RULES}.
 */
export const EXPANSION_RULES: Partial<Record<GameId, Record<string, () => Promise<Rules>>>> = {
	briarwood: {
		riverfolk: async () =>
			(await import('./briarwood/riverfolk/HowToPlay.svelte')).default as Rules,
		underworld: async () =>
			(await import('./briarwood/underworld/HowToPlay.svelte')).default as Rules
	},
	emberholm: {
		ashfleet: async () => (await import('./emberholm/ashfleet/HowToPlay.svelte')).default as Rules,
		tidewild: async () => (await import('./emberholm/tidewild/HowToPlay.svelte')).default as Rules,
		'ashfleet-tidewild': async () =>
			(await import('./emberholm/tidewild/WithAshfleet.svelte')).default as Rules
	}
};

/** The rules page for `expansion` (or combo) of `game`, or the base game's. */
export function rulesFor(game: GameId, expansion?: string | null): () => Promise<Rules> {
	return (expansion && EXPANSION_RULES[game]?.[expansion]) || GAME_RULES[game];
}
