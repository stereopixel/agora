import { describe, expect, test } from 'bun:test';
import { addNews, ackNews, emptyNews, NEWS_MAX, type NewsItem } from './news.js';

const item = (title: string): NewsItem => ({ title, lines: [] });
const titles = (log: ReturnType<typeof emptyNews>) => log.items.map((i) => i.title);

describe('news kept until dismissed', () => {
	test('queues in order, each with its own id; OK drops the oldest', () => {
		let log = addNews(addNews(emptyNews(), item('a')), item('b'));
		expect(titles(log)).toEqual(['a', 'b']);
		expect(new Set(log.items.map((i) => i.id)).size).toBe(2);
		log = ackNews(log);
		expect(titles(log)).toEqual(['b']);
		expect(ackNews(ackNews(log)).items).toEqual([]);
	});

	test('past the cap the oldest go, and it counts how many', () => {
		let log = emptyNews();
		for (let i = 0; i < NEWS_MAX + 3; i++) log = addNews(log, item(String(i)));
		expect(log.items.length).toBe(NEWS_MAX);
		expect(log.items[0].title).toBe('3');
		expect(log.earlier).toBe(3);
		for (let i = 0; i < NEWS_MAX; i++) log = ackNews(log);
		expect(log.earlier).toBe(0);
	});
});
