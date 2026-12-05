/**
 * What the table tells you as it goes: sounds, the beats over the board, the pills on the mats,
 * kept updates and the log. Call it while the table is set up.
 */
import { untrack } from 'svelte';
import { MediaQuery } from 'svelte/reactivity';
import { sfx } from '#lib/audio/browser.svelte.js';
import type { DeltaPulse } from '#lib/design/table/Delta.svelte';
import { pulseOf, type PartLook } from '#lib/design/table/pulse.js';
import type { PublicView } from '#lib/engine/driftwake.js';
import { prefs } from '#lib/prefs.svelte.js';
import { News } from '../news.svelte.js';
import { useSounds } from '../sounds.svelte.js';
import { PATHS } from './Glyph.svelte';
import type { Part } from './beats.js';
import { eventText } from './eventText.logic.js';
import { faceColor, faceName } from './data.js';
import { Happenings } from './events.svelte.js';
import type { matFor } from './mat.js';
import { newsOf } from './news.js';
import { PACK, endCue, eventCues } from './sounds.js';

export interface FeedEnv {
	pub: () => PublicView | null;
	me: () => number;
	myMove: () => boolean;
	name: (seat: number) => string;
	mats: () => ReturnType<typeof matFor>[];
}

const LOOKS = {
	prestige: { color: 'var(--dw-prestige)', icon: PATHS.prestige, label: 'Prestige' },
	credits: { color: 'var(--ink-soft)', icon: PATHS.credits, label: 'Credits' }
} satisfies Record<string, PartLook>;
const partLook = (p: Part): PartLook =>
	p.what === 'card'
		? { color: faceColor(p.face), card: true, label: `${faceName(p.face)} played` }
		: LOOKS[p.what];

export function createFeeds(env: FeedEnv) {
	const pub = $derived(env.pub());
	const me = $derived(env.me());

	useSounds({
		packs: [PACK],
		myTurn: env.myMove,
		view: () => pub ?? null,
		map: (events) => eventCues(events, me, pub?.seats ?? 1)
	});
	let ended = false;
	$effect(() => {
		const done = !!pub?.outcome;
		if (done && !ended) sfx().play(endCue(pub!.outcome!.find((p) => p.seat === me)?.rank));
		ended = done;
	});

	const reduced = new MediaQuery('(prefers-reduced-motion: reduce)');
	const happen = new Happenings(undefined, () => reduced.current);
	$effect(() => {
		const p = pub;
		untrack(() => happen.feed(p ?? null));
	});
	$effect(() => () => happen.stop());
	const pulse = (seat: number): DeltaPulse | null => pulseOf(happen.gains[seat], partLook);
	/** Your own mat: the change takes your Prestige's (or Credits's) place for a moment. */
	const myMat = $derived.by(() => {
		const m = env.mats()[me];
		const g = happen.gains[me];
		if (!m || !g) return m ?? null;
		const change = (what: 'prestige' | 'credits') => {
			const n = g.parts.find((p) => p.what === what)?.n;
			return n ? { n, key: g.id, delay: g.delay, hold: g.hold } : null;
		};
		return {
			...m,
			// The solo score is worked out from both; Prestige alone is the score otherwise.
			change: pub?.mode === 'solo' ? null : change('prestige'),
			stats: m.stats.map((x) => (x.id === 'credits' ? { ...x, change: change('credits') } : x))
		};
	});

	/** If you keep updates: pay and losses, queued until you've read them. */
	const news = new News();
	let read: number | null = null;
	$effect(() => {
		const p = pub;
		if (!p) return;
		untrack(() => {
			if (read !== null && p.seq < read) {
				news.clear();
				read = null;
			}
			if (prefs.keepNews && read !== null && p.seq > read) {
				const fresh = p.events.slice(Math.max(0, p.events.length - (p.seq - read)));
				const n = newsOf(fresh, { who: env.name, text: (e) => eventText(e, me, env.name) });
				if (n) news.add(n);
			}
			read = p.seq;
		});
	});
	$effect(() => {
		if (!prefs.keepNews) untrack(() => news.clear());
	});

	return {
		happen,
		news,
		pulse,
		get myMat() {
			return myMat;
		}
	};
}
