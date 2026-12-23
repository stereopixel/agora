/**
 * The story wiring every table shares (docs/motion.md): the `Director` and everything outside the
 * table that has to know a story is playing. Call once while the table component initialises.
 *
 *  - its sounds play, and it stops with the table;
 *  - the bots of a practice table wait for it, and so do the tutorial's steps and scripted rivals;
 *  - the music under the table dips.
 *
 * What to tell stays the game's (`games/<g>/story.ts`), and so does when: the table hands each
 * update to `director.play`.
 */
import { untrack } from 'svelte';
import { useMusic } from '#lib/audio/music.svelte.js';
import { sfx } from '#lib/audio/browser.svelte.js';
import { Director } from '#lib/design/motion/director.svelte.js';
import { reportPace } from '#lib/design/motion/paced.svelte.js';
import { reportTelling } from '#lib/design/motion/telling.svelte.js';
import { prefs, SPEEDS } from '#lib/prefs.svelte.js';
import type { GameId } from '#lib/engine/index.js';
import { useTutorial } from '#lib/tutorial/context.svelte.js';

export interface StoryOptions<S> {
	game: GameId;
	/** Whether things may move (`TableWatch.motion`). */
	motion: () => number;
	/**
	 * When the story holds the bar. By default while a scene is told: your own small moves
	 * (asides) leave the bar's answers alone.
	 */
	telling?: (director: Director<S>) => boolean;
}

export function useStory<S>(o: StoryOptions<S>) {
	const director = new Director<S>({
		motion: () => o.motion() > 0,
		speed: () => SPEEDS[prefs.speed],
		// a story's sounds are authored step by step (a count climbs a scale), so none are thinned
		cue: (cues) => void sfx().playAll(cues)
	});
	$effect(() => reportPace(director.pace));
	const telling = $derived(
		o.telling ? o.telling(director) : director.playing && director.scene !== null
	);
	$effect(() => () => director.stop());
	reportTelling(() => telling);
	const tutorial = useTutorial();
	$effect(() => {
		const playing = director.playing;
		untrack(() => tutorial?.reportStory?.(playing));
	});
	useMusic(o.game, () => director.playing);
	return {
		director,
		/** The story holds the bar, and your answers wait for it. */
		get telling() {
			return telling;
		}
	};
}
