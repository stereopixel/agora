/**
 * Plays what `beats.ts` reads from new events: the beat over the board (one at a time, faster when
 * they pile up, never holding up the game) and the Prestige and Credits pills on the mats. All
 * decoration: the log stays the record.
 */
import type { Event, PublicView } from '#lib/engine/driftwake.js';
import type { Gain } from '#lib/design/table/pulse.js';
import { BeatQueue, realClock, type Clock } from '../beats.js';
import { happened, pills, type Beat, type Part } from './beats.js';

export const TIMING = {
	/** A roll (the dice tumble for `tumble` first), a contract's result, anything else. */
	roll: 3200,
	tumble: 700,
	result: 5000,
	other: 3200,
	gap: 200,
	/** A pill on a mat. */
	pill: 5000
};

export class Happenings {
	/** The beat now over the board. */
	beat = $state<{ id: number; beat: Beat; ms: number } | null>(null);
	gains = $state<Record<number, Gain<Part>>>({});
	/** The seat whose dice are tumbling now. */
	tumbling = $state<number | null>(null);

	#id = 0;
	/** The seat taking a bonus card in the view before this one. */
	#bonus: number | null = null;
	readonly #q: BeatQueue<Beat>;

	constructor(clock: Clock = realClock, still: () => boolean = () => false) {
		this.#q = new BeatQueue<Beat>({
			clock,
			gap: TIMING.gap,
			play: (beat, speed) => {
				const ms =
					(beat.kind === 'roll'
						? TIMING.roll
						: beat.kind === 'result'
							? TIMING.result
							: TIMING.other) * speed;
				const id = ++this.#id;
				this.beat = { id, beat, ms };
				if (beat.kind === 'roll' && !still()) {
					this.tumbling = beat.seat;
					this.#q.after(TIMING.tumble * speed, () => {
						if (this.beat?.id === id) this.tumbling = null;
					});
				}
				this.#q.after(ms, () => {
					if (this.beat?.id !== id) return;
					this.beat = null;
					this.tumbling = null;
				});
				return ms;
			}
		});
	}

	feed(pub: PublicView | null) {
		if (!pub) return;
		const { reset, fresh } = this.#q.take<Event>({ seq: pub.seq, events: pub.events });
		const bonus = this.#bonus;
		this.#bonus = pub.bonus?.[0] ?? null;
		if (reset || !fresh.length) return;
		const h = happened(fresh, bonus);
		for (const [seat, parts] of pills(h)) {
			const id = ++this.#id;
			const delta = parts.reduce((n, p) => n + p.n, 0);
			this.gains = { ...this.gains, [seat]: { id, delta, parts, delay: 0, hold: TIMING.pill } };
			this.#q.after(TIMING.pill, () => {
				if (this.gains[seat]?.id !== id) return;
				const { [seat]: _, ...rest } = this.gains;
				this.gains = rest;
			});
		}
		this.#q.push(h.beats);
	}

	/** Stops everything (the table is going away). */
	stop() {
		this.#q.stop();
	}
}
