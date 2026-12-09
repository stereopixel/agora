/**
 * Plays what `beats.ts` reads from new events: the beat over the woods (one at a time, faster
 * when they pile up, never holding up the game), the pills on the mats, cards in flight and the
 * glades others just touched. All decoration: the log stays the record.
 */
import type { Cue } from '#lib/audio/cue.js';
import type { Event, Move, PublicView } from '#lib/engine/briarwood.js';
import { BeatQueue, realClock, type Clock } from '../beats.js';
import type { FxCall } from '#lib/fx/fx.js';
import { happened, type Beat, type Part, type Pop, type Trip } from './beats.js';
import { fxFor, fxOfEvents } from './fx.js';
import { beatCues } from './sounds.js';

export const TIMING = {
	/** How long a battle's card stays, and any other. */
	battle: 4500,
	other: 3600,
	gap: 200,
	/** A new turn or a crafted card: a glance is enough. */
	brief: 1500,
	/** A pill on a mat, an arrow on the board. */
	pill: 5000,
	/** A change shows in place of a score or count, so it goes sooner. */
	gain: 2400,
	trail: 4000,
	/** A card in flight, and the pause between two. */
	flight: 1400,
	stagger: 160
};

/** More new events than this at once (a catch-up): their effects are skipped, the beats still play. */
export const FX_BACKLOG = 12;

export type Gain = { id: number; delta: number; parts: Part[]; delay: number; hold: number };
export type Flight = Trip & { id: number; delay: number };

export class Happenings {
	/** The beat now over the board. */
	beat = $state<{ id: number; beat: Beat; ms: number } | null>(null);
	gains = $state<Record<number, Gain>>({});
	flights = $state<Flight[]>([]);
	/** Glades where something just happened, and where pieces were just lost. */
	placed = $state<number[]>([]);
	hit = $state<number[]>([]);
	trail = $state<Move[]>([]);
	pops = $state<Pop[]>([]);

	#id = 0;
	#me = 0;
	#seats = 0;
	#marks = 0;
	readonly #q: BeatQueue<Beat>;
	readonly #onCues: ((cues: Cue[]) => void) | null;
	/** Plays effects; says whether they play (they carry their own sounds when they do). */
	readonly #onFx: ((calls: FxCall[], seed: number) => boolean) | null;
	/** Where a battle is being fought, for an ambush's effect. */
	#battleGlade: number | null = null;

	constructor(
		clock: Clock = realClock,
		onCues: ((cues: Cue[]) => void) | null = null,
		onFx: ((calls: FxCall[], seed: number) => boolean) | null = null
	) {
		this.#onCues = onCues;
		this.#onFx = onFx;
		this.#q = new BeatQueue<Beat>({
			clock,
			gap: TIMING.gap,
			play: (beat, speed) => {
				const whole =
					beat.kind === 'battle'
						? TIMING.battle
						: beat.kind === 'turn' || beat.kind === 'crafted'
							? TIMING.brief
							: TIMING.other;
				const ms = whole * speed;
				const id = ++this.#id;
				this.beat = { id, beat, ms };
				// effects start with the beat; a hurried beat goes without, and then sounds its own way
				const effects =
					speed >= 1 && (this.#onFx?.(fxFor(beat, this.#battleGlade), id * 31) ?? false);
				this.#onCues?.(beatCues(beat, this.#me, this.#seats, effects));
				this.#q.after(ms, () => {
					if (this.beat?.id === id) this.beat = null;
				});
				return ms;
			}
		});
	}

	feed(pub: PublicView | null, me: number) {
		if (!pub) return;
		const { reset, fresh } = this.#q.take<Event>({ seq: pub.logged, events: pub.events });
		if (reset || !fresh.length) return;
		this.#me = me;
		this.#seats = pub.seats;
		const h = happened(pub.events, fresh.length, me);
		this.#battleGlade = pub.battle?.glade ?? null;
		if (fresh.length <= FX_BACKLOG) this.#onFx?.(fxOfEvents(fresh), pub.logged);

		for (const [seat, parts] of h.gains) {
			const id = ++this.#id;
			const delta = parts.reduce((n, p) => n + p.n, 0);
			this.gains = { ...this.gains, [seat]: { id, delta, parts, delay: 0, hold: TIMING.gain } };
			this.#q.after(TIMING.pill, () => {
				if (this.gains[seat]?.id !== id) return;
				const { [seat]: _, ...rest } = this.gains;
				this.gains = rest;
			});
		}

		if (h.trips.length) {
			const flying = h.trips.map((t, i) => ({ ...t, id: ++this.#id, delay: i * TIMING.stagger }));
			this.flights = [...this.flights, ...flying];
			const ids = new Set(flying.map((f) => f.id));
			this.#q.after(TIMING.flight + flying.length * TIMING.stagger + 100, () => {
				this.flights = this.flights.filter((f) => !ids.has(f.id));
			});
		}

		if (h.placed.length || h.hit.length) {
			const mine = ++this.#marks;
			this.placed = h.placed;
			this.hit = h.hit;
			this.trail = h.trail;
			this.pops = h.pops;
			this.#q.after(TIMING.trail, () => {
				if (this.#marks !== mine) return;
				this.placed = [];
				this.hit = [];
				this.trail = [];
				this.pops = [];
			});
		}

		this.#q.push(h.beats);
	}

	/** Stops everything (the table is going away). */
	stop() {
		this.#q.stop();
	}
}
