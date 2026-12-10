/**
 * The table's beats in motion: it feeds new events to a {@link BeatQueue}, shows one at a time,
 * and sounds and draws each as it starts. It also knows while the end-of-game count is still running, so
 * the results wait for it.
 */
import { untrack } from 'svelte';
import { sfx } from '#lib/audio/browser.svelte.js';
import type { PublicView } from '#lib/engine/marchwall.js';
import type { FxCall } from '#lib/fx/fx.js';
import { BeatQueue, beatFx } from '../beats.js';
import { beats, countsDown, hold, paced, type Beat } from './beats.js';
import { fxFor } from './fx.js';
import { beatCue } from './sounds.js';

export function useBeats(o: {
	pub: () => PublicView | null;
	me: () => number;
	/** Plays a beat's pixel effects (`FxPlayer.playAll`); says whether they play. */
	fx?: (calls: FxCall[], seed: number) => boolean;
}) {
	let now = $state.raw<{ beat: Beat; n: number } | null>(null);
	/** Final scorings not yet shown to the end. */
	let counting = $state(0);
	let n = 0;
	const player = sfx();
	void player.load('ui');
	const queue = new BeatQueue<Beat>({
		play: (beat, speed) => {
			now = { beat, n: ++n };
			// effects start with the beat; a hurried beat goes without (docs/fx.md)
			if (beatFx(speed)) o.fx?.(fxFor(beat), n * 31);
			const cue = beatCue(beat, o.me(), o.pub()?.seats ?? 2);
			if (cue) player.play(cue);
			const mine = n;
			const ms = hold(beat) * speed;
			queue.after(ms, () => {
				if (now?.n === mine) now = null;
				if (beat.kind === 'score' && beat.last) counting = Math.max(0, counting - 1);
			});
			return ms;
		},
		gap: 120,
		paced,
		skipped: (missed) => (counting = Math.max(0, counting - countsDown(missed)))
	});
	$effect(() => {
		const pub = o.pub();
		if (!pub) return;
		untrack(() => {
			const { reset, fresh } = queue.take(pub);
			if (reset) {
				now = null;
				counting = 0;
				return;
			}
			const next = beats(fresh as PublicView['events']);
			counting += countsDown(next);
			queue.push(next);
		});
	});
	$effect(() => () => queue.stop());
	return {
		get now() {
			return now;
		},
		get counting() {
			return counting > 0;
		},
		/** Straight to the results. */
		skip() {
			queue.stop();
			now = null;
			counting = 0;
		}
	};
}
