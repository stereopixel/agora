/**
 * Updates a player chose to keep until they dismiss them (`prefs.keepNews`): what a game's beats
 * showed, queued oldest first. Pure; `news.svelte.ts` holds the state, `design/table/NewsStack`
 * draws it, and each game words its own entries (`games/<g>/news.ts`).
 */

/** Some of one thing: a good's glyph in its colour, or a card (`card`) of a colour. */
export interface NewsPart {
	n: number;
	/** A colour (a CSS value). */
	color: string;
	/** A stroked glyph on a 24-unit grid. */
	icon?: string;
	card?: boolean;
	label: string;
	/** The amount in words where a bare count reads badly (money): "40k". */
	text?: string;
}
export interface NewsLine {
	seat: number;
	who: string;
	/** What came (`n` > 0) and went. */
	parts: NewsPart[];
}
export interface NewsItem {
	title: string;
	lines: NewsLine[];
	/** A second sentence under the title. */
	note?: string;
}
export interface NewsLog {
	/** Unread, oldest first. */
	items: (NewsItem & { id: number })[];
	/** Dropped to stay under the cap: the game's log still has them. */
	earlier: number;
	next: number;
}

export const NEWS_MAX = 30;

export const emptyNews = (): NewsLog => ({ items: [], earlier: 0, next: 1 });

export function addNews(log: NewsLog, item: NewsItem): NewsLog {
	const items = [...log.items, { ...item, id: log.next }];
	const over = Math.max(0, items.length - NEWS_MAX);
	return { items: items.slice(over), earlier: log.earlier + over, next: log.next + 1 };
}

/** The oldest has been read. */
export function ackNews(log: NewsLog): NewsLog {
	const items = log.items.slice(1);
	return { ...log, items, earlier: items.length ? log.earlier : 0 };
}
