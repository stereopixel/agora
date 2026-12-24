/**
 * What the table tells and in what order (docs/motion.md): each change becomes a story, and the step
 * it has reached says whose reserve is on the board, which birds are lit and how far the scores are
 * counted. Call once while the table initialises.
 */
import { untrack } from 'svelte';
import { sfx } from '#lib/audio/browser.svelte.js';
import type { Director } from '#lib/design/motion/director.svelte.js';
import type { Action, PrivateView, PublicView } from '#lib/engine/hedgerow.js';
import { watchChange } from '../changes.svelte.js';
import type { Counting } from './Counted.svelte';
import type { GameTable } from '../table.svelte.js';
import { endCue, eventsSince, storyFor, type Scene } from './story.js';
import { SURVEYED } from './surveying.js';

export interface Shown {
	pub: PublicView | null;
	priv: PrivateView | null;
	legal: Action[];
}

export interface ToldOptions {
	watch: GameTable<PublicView, PrivateView, Action>;
	director: Director<Shown>;
	live: () => Shown;
	me: () => number;
	who: (seat: number) => string;
	root: () => string;
}

export function useTold({ watch, director, live, me, who, root }: ToldOptions) {
	const scene = $derived((director.boardPart?.data as Scene | undefined) ?? null);
	/** The table when the turn being taken began: what the turn came to is told against it. */
	let start: PublicView | null = null;
	watchChange(
		() => watch.pub,
		(prev, now) => {
			if (!now) return;
			if (prev && now.eventCount < prev.eventCount) return director.skip();
			start ??= prev ?? now;
			director.play(storyFor(prev, now, { me: me(), who, root: root(), start }), untrack(live));
			const round = eventsSince(prev, now).some((e) => e.type === 'round');
			if (!prev || round || prev.current !== now.current) start = now;
			if (prev && !prev.outcome && now.outcome) {
				const won = now.outcome.find((o) => o.seat === me())?.rank === 1;
				director.whenShown(() => void sfx().playAll([endCue(won)]));
			}
		}
	);

	let log = $state.raw<{ id: number; text: string }[]>([]);
	let lastStory: unknown = null;
	$effect(() => {
		const latest = director.last;
		if (!latest || latest === lastStory) return;
		lastStory = latest;
		untrack(() => {
			const lines = latest.steps.map((s) => (s.sub ? `${s.title}. ${s.sub}` : s.title));
			const from = log[0]?.id ?? 0;
			const more = lines.map((text, i) => ({ id: from + i + 1, text })).reverse();
			log = [...more, ...log].slice(0, 160);
		});
	});
	return {
		get scene() {
			return scene;
		},
		/** Whose reserve the step happens in. */
		get seat() {
			return scene && 'seat' in scene ? scene.seat : null;
		},
		/** The table as far as the story has come: its numbers change as things land. */
		get pub() {
			return scene?.kind === 'reserve' ? scene.pub : null;
		},
		/** The birds lit (`spotKey`). */
		get lit(): string[] {
			if (scene?.kind === 'score' || scene?.kind === 'survey') return scene.lit.map((m) => m.key);
			return scene?.kind === 'reserve' && scene.lit ? [scene.lit] : [];
		},
		/** What each bird shows while it is counted, and in whose colour. */
		get marks(): Counting | null {
			if (scene?.kind !== 'survey' && !(scene?.kind === 'score' && scene.onBirds)) return null;
			return {
				of: new Map(scene.lit.map((m) => [m.key, m.text])),
				tally: scene.kind === 'survey' || scene.tally,
				seat: scene.seat
			};
		},
		get totals(): readonly number[] | null {
			if (scene?.kind === 'score' || scene?.kind === 'survey') return scene.totals;
			// a survey still to be told: not in anyone's points yet
			return (director.held.get(SURVEYED) as number[] | undefined) ?? null;
		},
		get log() {
			return log;
		}
	};
}
