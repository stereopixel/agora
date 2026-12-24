/**
 * What a Colossi table shows while it tells what just happened (docs/motion.md): the cities and your
 * hand as the story has reached them, the scene the table draws itself, and the log of it all.
 */
import { untrack } from 'svelte';
import type { Action, Held, PrivateView, PublicView } from '#lib/engine/colossi.js';
import { sfx } from '#lib/audio/browser.svelte.js';
import { watchChange } from '../changes.svelte.js';
import { useStory } from '../story.svelte.js';
import { endCue, linesFor, storyFor, type HeldCities, type Scene, type Teller } from './story.js';

export interface Live {
	pub: PublicView | null;
	priv: PrivateView | null;
	legal: Action[];
}
interface Shown extends Live {
	/** Your hand before this update: it stays till everyone's cards have been seen. */
	before: Held[];
}
interface Options {
	live: () => Live;
	teller: () => Teller;
	motion: () => number;
}

export class Told {
	readonly #story;
	readonly #o: Options;
	#held: Held[] = [];
	/** What this browser saw, newest first. */
	log = $state.raw<{ id: number; text: string }[]>([]);

	/** While a table's component is made: it watches the game from then on. */
	constructor(o: Options) {
		this.#o = o;
		this.#story = useStory<Shown>({ game: 'colossi', motion: o.motion });
		watchChange(
			() => o.live().pub,
			(prev, now) => {
				if (!now) return;
				const { director } = this;
				if (prev && now.events.length < prev.events.length) return director.skip();
				const teller = o.teller();
				const before = this.#held;
				director.play(
					storyFor(prev, now, teller),
					untrack(() => ({ ...o.live(), before }))
				);
				this.#note(linesFor(prev, now, teller));
				if (prev && !prev.outcome && now.outcome) {
					const won = now.outcome.find((x) => x.seat === teller.me)?.rank === 1;
					director.whenShown(() => void sfx().playAll([endCue(won)]));
				}
			}
		);
		$effect(() => {
			this.#held = o.live().priv?.hand ?? [];
		});
	}

	get director() {
		return this.#story.director;
	}
	get telling() {
		return this.#story.telling;
	}
	readonly #now = $derived.by<Shown>(
		() => this.director.scene ?? { ...this.#o.live(), before: [] }
	);
	readonly scene = $derived.by(() => (this.director.boardPart?.data as Scene | undefined) ?? null);
	/** The table as the story has it: a pick's cities, then a conflict's, wait for their step. */
	readonly pub = $derived.by(() => {
		const { held } = this.director;
		const cities = (held.get('picks') ?? held.get('war')) as HeldCities | undefined;
		const { pub } = this.#now;
		return cities && pub ? { ...pub, cities } : pub;
	});
	readonly priv = $derived.by(() => this.#now.priv);
	readonly legal = $derived.by(() => this.#now.legal);
	readonly hand = $derived.by(() =>
		this.director.held.has('picks') ? this.#now.before : (this.priv?.hand ?? [])
	);
	/** Everyone's cards, while they are up. */
	readonly picks = $derived.by(() => (this.scene?.kind === 'picks' ? this.scene : null));
	playOf = (seat: number) => {
		const { picks } = this;
		const play = picks?.plays.find((p) => p.seat === seat);
		return play && picks ? { play, age: picks.age } : null;
	};

	#note(lines: string[]) {
		const from = (this.log[0]?.id ?? 0) + 1;
		this.log = [...lines.map((text, i) => ({ id: from + i, text })).reverse(), ...this.log].slice(
			0,
			200
		);
	}
}
