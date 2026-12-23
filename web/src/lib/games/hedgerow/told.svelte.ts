/**
 * What the table shows while a story is told (docs/motion.md): the snapshot the story has reached,
 * the reserve it happens in, the bird that is lit, and the scores as far as they are counted. Call
 * once while the table initialises.
 */
import { untrack } from 'svelte';
import { sfx } from '#lib/audio/browser.svelte.js';
import type { Action, PrivateView, PublicView } from '#lib/engine/hedgerow.js';
import { watchChange } from '../changes.svelte.js';
import { useSounds } from '../sounds.svelte.js';
import { useStory } from '../story.svelte.js';
import type { GameTable } from '../table.svelte.js';
import { endCue, storyFor, type Scene } from './story.js';

export interface Shown {
	pub: PublicView | null;
	priv: PrivateView | null;
	legal: Action[];
}

export interface ToldOptions {
	watch: GameTable<PublicView, PrivateView, Action>;
	me: () => number;
	who: (seat: number) => string;
	root: () => string;
}

export function useTold({ watch, me, who, root }: ToldOptions) {
	const story = useStory<Shown>({ game: 'hedgerow', motion: () => watch.motion });
	const { director } = story;
	const live = $derived<Shown>({ pub: watch.pub, priv: watch.priv, legal: watch.legal });
	const shown = $derived(director.scene ?? live);
	const scene = $derived((director.boardPart?.data as Scene | undefined) ?? null);
	watchChange(
		() => watch.pub,
		(prev, now) => {
			if (!now) return;
			if (prev && now.eventCount < prev.eventCount) return director.skip();
			director.play(
				storyFor(prev, now, { me: me(), who, root: root() }),
				untrack(() => live)
			);
			if (prev && !prev.outcome && now.outcome) {
				const won = now.outcome.find((o) => o.seat === me())?.rank === 1;
				director.whenShown(() => void sfx().playAll([endCue(won)]));
			}
		}
	);
	useSounds({ packs: ['hedgerow'], myTurn: () => !story.telling && shown.legal.length > 0 });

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
		director,
		get telling() {
			return story.telling;
		},
		get pub() {
			return shown.pub;
		},
		get priv() {
			return shown.priv;
		},
		get legal() {
			return shown.legal;
		},
		get scene() {
			return scene;
		},
		/** The reserve the step happens in, when it is another player's. */
		get seat() {
			return scene?.kind === 'reserve' && scene.seat !== me() ? scene.seat : null;
		},
		/** The bird lit (`spotKey`). */
		get lit() {
			return scene?.kind === 'reserve' ? scene.lit : null;
		},
		get totals(): readonly number[] | null {
			return scene?.kind === 'score' ? scene.totals : null;
		},
		get log() {
			return log;
		}
	};
}
