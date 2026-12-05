/** The updates a player keeps until they dismiss them (`prefs.keepNews`), fed from the events. */
import { untrack } from 'svelte';
import { prefs } from '#lib/prefs.svelte.js';
import type { PublicView } from '#lib/engine/marchwall.js';
import { since } from '../beats.js';
import { News } from '../news.svelte.js';
import { newsItem } from './news.js';

export function useKeptNews(pub: () => PublicView | null, who: (seat: number) => string) {
	const news = new News();
	let seen = -1;
	$effect(() => {
		const p = pub();
		if (!p) return;
		untrack(() => {
			// the first view, or a new game, only sets where "new" starts
			const fresh = seen < 0 || p.seq < seen ? [] : since(p, seen);
			seen = p.seq;
			if (!prefs.keepNews) return news.clear();
			for (const e of fresh) {
				const item = newsItem(e, { who });
				if (item) news.add(item);
			}
		});
	});
	return news;
}
