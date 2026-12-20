/** The updates a player keeps until they dismiss them (`prefs.keepNews`), fed from the events. */
import type { PublicView } from '#lib/engine/marchwall.js';
import { useNewsFeed } from '../feeds.svelte.js';
import type { NewsItem } from '../news.js';
import { newsItem } from './news.js';

export function useKeptNews(pub: () => PublicView | null, who: (seat: number) => string) {
	return useNewsFeed({
		seq: () => pub()?.seq ?? null,
		events: () => pub()?.events ?? [],
		build: (fresh) =>
			fresh.map((e) => newsItem(e, { who })).filter((x): x is NewsItem => x !== null)
	});
}
