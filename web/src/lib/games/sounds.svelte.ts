/**
 * The sound wiring every table shares. Call `useSounds` once while the table component initialises:
 *
 *  - it loads the game's packs (and `ui`);
 *  - it plays the shared "your turn" chime when the turn comes to you, and notifies a player who
 *    is away from an online table (notify/turn.svelte.ts).
 *
 * What a move sounds like is the story's (`games/<g>/story.ts`), so sound and animation line up.
 */
import { sfx } from '#lib/audio/browser.svelte.js';
import type { Cue } from '#lib/audio/cue.js';
import { turnEnded, turnStarted } from '#lib/notify/turn.svelte.js';

export interface SoundOptions {
	/** Packs beyond the shared `ui` one. */
	packs: string[];
	/** The table shows that it waits on you: true only once the story is told. */
	myTurn: () => boolean;
}

export function useSounds(o: SoundOptions) {
	const player = sfx();
	for (const pack of ['ui', ...o.packs]) void player.load(pack);

	let was: boolean | null = null;
	$effect(() => {
		const now = o.myTurn();
		if (was === false && now) {
			player.play({ id: 'ui.turn' });
			void turnStarted();
		} else if (was && !now) void turnEnded();
		was = now;
	});
}

/** One-off sound from a handler (a tap, a confirm). */
export function cue(id: string, extra: Omit<Cue, 'id'> = {}) {
	sfx().play({ id, ...extra });
}
