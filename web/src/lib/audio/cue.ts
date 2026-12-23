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

/** Steps of a major pentatonic scale, in semitones: any run of them sounds in tune. */
export const CLIMB = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26] as const;

/** How an amount counts up: one `tick` per `per` of it, and a `till` sound from `tillFrom` up. */
export interface Count {
	tick: string;
	per: number;
	till?: { id: string; from: number };
}

/** One tick of a count: when it sounds (ms from the start), the running amount it shows, its cue. */
export interface Tick {
	at: number;
	value: number;
	cue: Cue;
}

/**
 * An amount counting up, heard and seen: one tick per `per` of it (at least one, at most
 * `CLIMB.length`), each the next step up a pentatonic scale, so a bigger sum climbs further and
 * ends higher. Ticks start 75 ms apart and speed up a little; a sum of `till.from` or more ends
 * on the till sound. `value` is the amount reached at that tick, for the number to roll with it.
 * `voice` is `voiceOf(seat, …)`.
 */
export function countUp(amount: number, c: Count, voice: Pick<Cue, 'gain' | 'pan'> = {}): Tick[] {
	const n = Math.max(1, Math.min(CLIMB.length, Math.ceil(amount / c.per)));
	const out: Tick[] = [];
	let at = 0;
	for (let i = 0; i < n; i++) {
		out.push({
			at: Math.round(at),
			value: i === n - 1 ? amount : Math.round(((i + 1) / n) * amount),
			cue: { id: c.tick, ...voice, rate: 2 ** (CLIMB[i] / 12), gap: 0, delay: at / 1000 }
		});
		at += 75 - Math.min(20, i * 2);
	}
	if (c.till && amount >= c.till.from)
		out.push({
			at: Math.round(at),
			value: amount,
			cue: { id: c.till.id, ...voice, gap: 0, delay: at / 1000 }
		});
	return out;
}
