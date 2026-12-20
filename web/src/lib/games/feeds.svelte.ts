/**
 * Shared reactive table-feed helpers used across games:
 *  - `useNewsFeed`: tracks `News` entries from an advancing event sequence and clears them when
 *    a new game starts or `prefs.keepNews` is turned off.
 *  - `applyMatDeltas`: overlays temporary floating `Swap` deltas from a `Gain` onto a player's
 *    `Mat` score and stat rows.
 */
import { untrack } from 'svelte';
import type { Mat } from '#lib/design/table/mat.js';
import type { Gain } from '#lib/design/table/pulse.js';
import { prefs } from '#lib/prefs.svelte.js';
import { News } from './news.svelte.js';
import type { NewsItem } from './news.js';

export interface NewsFeedOptions<E> {
	/** Current event sequence number (null before the first view). */
	seq: () => number | null;
	/** Events array from the public view. */
	events: () => readonly E[];
	/** Builds zero, one, or multiple `NewsItem`s from the newly arrived events (or `count` delta). */
	build: (fresh: E[], count: number) => NewsItem | NewsItem[] | null;
}

export function useNewsFeed<E>(o: NewsFeedOptions<E>): News {
	const news = new News();
	let read: number | null = null;

	$effect(() => {
		const seq = o.seq();
		if (seq === null) return;
		const events = o.events();
		untrack(() => {
			if (read !== null && seq < read) {
				news.clear();
				read = null;
			}
			if (prefs.keepNews && read !== null && seq > read) {
				const count = seq - read;
				const fresh = events.slice(Math.max(0, events.length - count));
				const built = o.build(fresh, count);
				if (Array.isArray(built)) {
					for (const item of built) news.add(item);
				} else if (built) {
					news.add(built);
				}
			}
			read = seq;
		});
	});

	$effect(() => {
		if (!prefs.keepNews) untrack(() => news.clear());
	});

	return news;
}

export interface DiffNewsFeedOptions<V> {
	/** Current public view (null before the first view). */
	view: () => V | null;
	/** Optional reset detector (e.g. a new game started); clears kept news and resets `prev`. */
	resetWhen?: (prev: V, next: V) => boolean;
	/** Computes zero, one, or multiple `NewsItem`s between `prev` and `next`. */
	diff: (prev: V | null, next: V) => NewsItem | NewsItem[] | null;
}

/** Tracks `News` entries by diffing consecutive views (for games without an event `seq`). */
export function useDiffNewsFeed<V>(o: DiffNewsFeedOptions<V>): News {
	const news = new News();
	let prev: V | null = null;

	$effect(() => {
		const next = o.view();
		if (!next) return;
		untrack(() => {
			if (prev && o.resetWhen?.(prev, next)) {
				news.clear();
				prev = null;
			}
			if (prefs.keepNews) {
				const built = o.diff(prev, next);
				if (Array.isArray(built)) {
					for (const item of built) news.add(item);
				} else if (built) {
					news.add(built);
				}
			}
			prev = next;
		});
	});

	$effect(() => {
		if (!prefs.keepNews) untrack(() => news.clear());
	});

	return news;
}

/** Overlays a temporary `Gain`'s deltas onto a `Mat`'s score and matching stat rows. */
export function applyMatDeltas<P extends { n: number }>(
	mat: Mat | undefined,
	gain: Gain<P> | undefined,
	scoreMatch: ((part: P) => boolean) | null,
	statMatchers: Record<string, (part: P) => boolean> = {}
): Mat | null {
	if (!mat || !gain) return mat ?? null;
	const changeFor = (pred: ((part: P) => boolean) | null) => {
		if (!pred) return null;
		const n = gain.parts.find(pred)?.n;
		return n ? { n, key: gain.id, delay: gain.delay, hold: gain.hold } : null;
	};
	return {
		...mat,
		change: changeFor(scoreMatch),
		stats: mat.stats.map((s) => {
			const pred = statMatchers[s.id];
			return pred ? { ...s, change: changeFor(pred) } : s;
		})
	};
}
