/**
 * The sound wiring every table shares, so a game only says which sounds its events make
 * (`games/<g>/sounds.ts`). Call `useSounds` once while the table component initialises.
 *
 *  - loads the game's packs (and `ui`);
 *  - plays the shared "your turn" chime when the turn comes to you;
 *  - turns each new batch of events into cues with the game's `map` (the first view only sets
 *    where "new" starts, so a reload is silent), at most a few at once.
 *
 * Events a game already shows as beats play their sounds with the beat instead (so sound and
 * animation line up); `map` covers the rest.
 */
import { sfx } from '#lib/audio/browser.svelte.js';
import { throttle, type Cue } from '#lib/audio/cue.js';
import { since, type Eventful } from './beats.js';

export interface SoundOptions<E> {
	/** Packs beyond the shared `ui` one. */
	packs: string[];
	myTurn: () => boolean;
	/** The latest public view (null before there is one). */
	view: () => Eventful<E> | null;
	/** Cues for events no beat covers, oldest first. Must use public information only. */
	map: (events: E[]) => Cue[];
	/** Optional game outcome standings; when they appear, plays `endCue(myRank)`. */
	outcome?: () => readonly { seat: number; rank: number }[] | null | undefined;
	/** This player's seat index (used with `outcome`). */
	me?: () => number;
	/** Maps the player's final rank to a victory/defeat cue. */
	endCue?: (rank: number | undefined) => Cue;
}

export function useSounds<E>(o: SoundOptions<E>) {
	const player = sfx();
	for (const pack of ['ui', ...o.packs]) void player.load(pack);

	let seen = -1;
	$effect(() => {
		const v = o.view();
		if (!v) return;
		const first = seen < 0 || v.seq < seen;
		const fresh = first ? [] : since(v, seen);
		seen = v.seq;
		if (fresh.length) player.playAll(throttle(o.map(fresh)));
	});

	let was: boolean | null = null;
	$effect(() => {
		const now = o.myTurn();
		if (was === false && now) player.play({ id: 'ui.turn' });
		was = now;
	});

	if (o.outcome && o.endCue) {
		let ended = false;
		const getOutcome = o.outcome;
		const cueFor = o.endCue;
		$effect(() => {
			const out = getOutcome();
			const done = !!out;
			if (done && !ended) {
				const me = o.me?.();
				const rank = me === undefined ? undefined : out.find((p) => p.seat === me)?.rank;
				player.play(cueFor(rank));
			}
			ended = done;
		});
	}
}

/** One-off sound from a handler (a tap, a confirm). */
export function cue(id: string, extra: Omit<Cue, 'id'> = {}) {
	sfx().play({ id, ...extra });
}
