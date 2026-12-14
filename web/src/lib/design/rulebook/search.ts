/**
 * The rulebook's search, pure: how a query and the rules' text are compared, and where a query
 * sits in a run of text (for highlighting). Folding keeps the text's length, so an index found in
 * the folded text is an index in the original.
 */

/** Lower case, curly quotes straight: "Don’t" finds "don't". Same length as `s`. */
export function fold(s: string): string {
	return s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
}

/** The query as it is compared: folded, spaces squeezed, trimmed. Empty means no search. */
export function needle(query: string): string {
	return fold(query).replace(/\s+/g, ' ').trim();
}

/** Whether `text` holds the (already folded) needle; an empty needle matches everything. */
export function holds(text: string, n: string): boolean {
	return !n || fold(text).replace(/\s+/g, ' ').includes(n);
}

/** Every start index of the needle in `text` (not overlapping). */
export function hits(text: string, n: string): number[] {
	if (!n) return [];
	const t = fold(text);
	const out: number[] = [];
	for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + n.length)) out.push(i);
	return out;
}
