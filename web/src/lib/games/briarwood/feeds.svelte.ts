/**
 * What just happened, as the table shows it: beats over the woods, pills and cards on the mats,
 * sounds, and the updates you asked to keep. Create it while a component initialises.
 */
import { untrack } from 'svelte';
import { useBed } from '#lib/audio/beds.svelte.js';
import { sfx } from '#lib/audio/browser.svelte.js';
import { throttle, voiceOf } from '#lib/audio/cue.js';
import type { DeltaPulse } from '#lib/design/table/Delta.svelte';
import type { FlightView } from '#lib/design/table/Flights.svelte';
import { pointOf, seatPoint } from '#lib/design/table/flights.js';
import type { Mat } from '#lib/design/table/mat.js';
import { pulseOf, type PartLook } from '#lib/design/table/pulse.js';
import type { Event, PublicView } from '#lib/engine/briarwood.js';
import { FxPlayer } from '#lib/fx/fx.svelte.js';
import { applyMatDeltas, useNewsFeed } from '../feeds.svelte.js';
import { useSounds } from '../sounds.svelte.js';
import type { Part } from './beats.js';
import { eventText } from './eventText.logic.js';
import { Happenings, type Flight } from './events.svelte.js';
import { GLYPHS } from './mat.js';
import { newsOf } from './news.js';
import { PACK, endCue, eventCues } from './sounds.js';

const PART_LOOK: Record<Part['kind'], PartLook> = {
	point: { color: 'var(--accent)', icon: GLYPHS.captain.d, label: 'points' },
	card: { color: 'var(--bw-card)', card: true, label: 'cards' },
	supporter: { color: 'var(--bw-card)', icon: GLYPHS.supporter.d, label: 'supporters' }
};

export interface Table {
	pub: PublicView | null;
	me: number;
	myTurn: boolean;
	name: (seat: number) => string;
}

export function createFeeds(table: () => Table) {
	/** The pixel effects over the woods (docs/fx.md); `FxLayer` draws them. */
	const fx = new FxPlayer((seat) => {
		const { me, pub } = table();
		return seat == null ? {} : voiceOf(seat, me, pub?.seats ?? 2);
	});
	const happen = new Happenings(
		undefined,
		(cs) => sfx().playAll(throttle(cs)),
		(calls, seed) => fx.playAll(calls, seed)
	);
	$effect(() => {
		const { pub, me } = table();
		untrack(() => happen.feed(pub, me));
	});
	$effect(() => () => {
		happen.stop();
		fx.clear();
	});

	// the woods under it all, and the music dipping while a beat card is up
	useBed('briarwood', () => happen.beat !== null);

	useSounds({
		packs: [PACK],
		myTurn: () => table().myTurn,
		view: () => {
			const { pub } = table();
			return pub ? { seq: pub.logged, events: pub.events } : null;
		},
		map: (events: Event[]) => eventCues(events, table().me, table().pub?.seats ?? 2),
		outcome: () => table().pub?.outcome ?? null,
		me: () => table().me,
		endCue
	});

	/** If you keep updates: what changed hands, queued until you've read it. */
	const news = useNewsFeed({
		seq: () => table().pub?.logged ?? null,
		events: () => table().pub?.events ?? [],
		build: (_fresh, count) => {
			const { pub, name } = table();
			return pub
				? newsOf(pub.events, count, { who: name, text: (e) => eventText(e, name) })
				: null;
		}
	});

	const flights = $derived<FlightView[]>(
		happen.flights.map((f: Flight) => ({
			id: f.id,
			delay: f.delay,
			color: 'var(--bw-card)',
			card: true,
			from: () => (f.from === 'board' ? pointOf('[data-deck]') : seatPoint(f.from)),
			to: () => seatPoint(f.to)
		}))
	);

	return {
		happen,
		fx,
		news,
		get flights() {
			return flights;
		},
		pulse: (seat: number): DeltaPulse | null =>
			pulseOf(happen.gains[seat], (p) => PART_LOOK[p.kind]),
		/** Your own mat: the change takes your score's (or your supporters') place for a moment. */
		myMat(mat: Mat | undefined): Mat | null {
			return applyMatDeltas(mat, happen.gains[table().me], (p) => p.kind === 'point', {
				supporters: (p) => p.kind === 'supporter'
			});
		}
	};
}
