/**
 * A sound a game asks for: which one, how loud, where in the stereo field. Games build these from
 * public events (see `games/<g>/sounds.ts`); the player (`sfx.svelte.ts`) turns them into audio.
 */
export interface Cue {
	/** A sprite id from a loaded pack, e.g. `ui.tap` or `emberholm.robber`. */
	id: string;
	/** 0–1, multiplied by the player's volume. Default 1. */
	gain?: number;
	/** -1 (left) to 1 (right). Default 0. */
	pan?: number;
	/** Playback rate, 1 is as recorded. Default 1. */
	rate?: number;
	/** Seconds to wait before it starts (to line cues up in a sequence). */
	delay?: number;
	/** Which volume channel it plays on. Default: `busOf(id)`. */
	bus?: Bus;
	/**
	 * Seconds the same sound must be apart to play (default the player's `minGap`): 0 for cues
	 * that are meant to overlap, like two dice striking the table together.
	 */
	gap?: number;
}

/** The most cues one burst of events may play, so a busy turn stays readable. */
export const MAX_BURST = 3;

/** One burst of cues made to fit: repeats of an id collapse into the first, then the first `max` stay. */
export function throttle(cues: readonly Cue[], max = MAX_BURST): Cue[] {
	const seen = new Set<string>();
	const out: Cue[] = [];
	for (const c of cues) {
		if (seen.has(c.id)) continue;
		seen.add(c.id);
		out.push(c);
		if (out.length === max) break;
	}
	return out;
}

/** Widest pan for a seat across the table: others sit left to right, you are in the middle. */
const SPREAD = 0.6;

/**
 * Where a seat's sounds come from: yours in the middle, the others spread left to right in the
 * order they sit after you (two players: both centred).
 */
export function panFor(seat: number, me: number, seats: number): number {
	if (seats <= 2 || seat === me) return 0;
	const rel = (((seat - me) % seats) + seats) % seats; // 1 … seats-1
	return -SPREAD + (2 * SPREAD * (rel - 1)) / (seats - 2);
}

/** Cue gain for something another player did: quieter than your own. */
export const OTHERS = 0.5;

/** How a seat's sounds play to you: yours full and centred, the others' quieter and panned. */
export const voiceOf = (seat: number, me: number, seats: number): Pick<Cue, 'gain' | 'pan'> => ({
	gain: seat === me ? 1 : OTHERS,
	pan: panFor(seat, me, seats)
});

/** The end of a game, for you: a win or a loss. */
export const outcomeCue = (won: boolean): Cue => ({ id: won ? 'ui.win' : 'ui.lose' });

/**
 * The volume channels: `fx` for what happens in the game, `ui` for the interface, `amb` for the
 * ambience bed and `music`. Each has its own slider under the master volume.
 */
export type Bus = 'fx' | 'ui' | 'amb' | 'music';

/** A one-shot's channel from its id: `ui.*` is the interface, everything else the game. */
export const busOf = (id: string): Bus => (id.startsWith('ui.') ? 'ui' : 'fx');
