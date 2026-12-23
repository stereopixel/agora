/** What a view must carry: a count of events so far, and the latest of them (oldest first). */
export interface Eventful<E> {
	seq: number;
	events: E[];
}

/** The new events in `pub` since `seen` (an event count), oldest first. */
export function since<E>(pub: Eventful<E>, seen: number): E[] {
	const n = Math.min(pub.seq - seen, pub.events.length);
	return n > 0 ? pub.events.slice(-n) : [];
}
