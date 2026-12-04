/** A table's queue of updates waiting to be read (`news.ts`). Not stored: a reload starts empty. */
import { ackNews, addNews, emptyNews, type NewsItem } from './news.js';

export class News {
	log = $state.raw(emptyNews());

	add(item: NewsItem) {
		this.log = addNews(this.log, item);
	}
	ok() {
		this.log = ackNews(this.log);
	}
	clear() {
		this.log = emptyNews();
	}
}
