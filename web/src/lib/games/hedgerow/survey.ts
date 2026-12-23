/** Where everyone stands in a survey (H9.1). Pure. */
import type { SurveyView } from '#lib/engine/hedgerow.js';
import { RULES } from './data.js';

/** 1 for first, ties alike; 0 with none of it. */
export function placeOf(counts: readonly number[], seat: number): number {
	const n = counts[seat];
	return n ? 1 + counts.filter((c) => c > n).length : 0;
}
export const ORDINAL = ['–', '1st', '2nd', '3rd', '4th', '5th', '6th'];

/** What it would pay now. */
export function worth(s: SurveyView, round: number, seat: number, most: boolean): number {
	if (s.points) return s.points[seat];
	const n = s.counts[seat];
	if (!most) return Math.min(5, n);
	const place = placeOf(s.counts, seat);
	if (!place) return 0;
	const tied = s.counts.filter((c) => c === n).length;
	const all = Array.from({ length: tied }, (_, i) => RULES.places[round][place - 1 + i] ?? 0);
	return Math.floor(all.reduce((a, b) => a + b, 0) / tied);
}
