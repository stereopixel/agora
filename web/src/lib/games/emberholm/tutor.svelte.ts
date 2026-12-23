/**
 * The tutorial's hold on Emberholm's table: a step may allow only one corner, side, hex, build,
 * card or trade, and a tap on anything else nudges instead of playing. It also reports what is
 * half-done (a corner picked, a build chosen), so a step can point at what comes next.
 */
import { untrack } from 'svelte';
import type { Dev } from '#lib/engine/emberholm.js';
import { useTutorial } from '#lib/tutorial/context.svelte.js';
import type { Mode } from './moves.svelte.js';

/** What the current step allows. */
interface Allowed {
	corner?: number;
	side?: number;
	hex?: number;
	mode?: Mode;
	buy?: boolean;
	trade?: boolean;
	dev?: Dev;
}

export class Tutor {
	readonly #tutorial = useTutorial();

	/** `draft`: what is half-done, read reactively. */
	constructor(draft: () => unknown) {
		$effect(() => {
			if (!this.active) return;
			const now = draft();
			untrack(() => this.#tutorial?.reportDraft(now));
		});
	}

	get active() {
		return !!this.#tutorial?.active;
	}
	private get allowed(): Allowed {
		return (this.#tutorial?.guard?.ui as Allowed | undefined) ?? {};
	}
	/** The phone tab the current step is about. */
	get tab(): string | null {
		if (!this.active) return null;
		const a = this.allowed;
		return a.mode || a.buy ? 'build' : a.dev ? 'hand' : null;
	}
	/** The one spot the step asks for, of all those marked: nothing else on the island distracts. */
	only(kind: 'corner' | 'side' | 'hex', all: number[]): number[] {
		// a step that only explains asks for no tap: nothing is marked
		if (this.active && !this.#tutorial?.interactive) return [];
		const want = this.active ? this.allowed[kind] : undefined;
		return want !== undefined && all.includes(want) ? [want] : all;
	}
	/**
	 * Runs `go` unless the tutorial's step is about something else. `strict`: only when the step
	 * names this very thing; otherwise a step that says nothing about this kind lets it through.
	 */
	guard<K extends keyof Allowed>(kind: K, value: Allowed[K], go: () => void, strict = false) {
		const t = this.#tutorial;
		if (t?.active) {
			t.catchUp?.();
			const want = this.allowed[kind];
			if (!t.interactive || (want === undefined ? strict : want !== value)) return t.nudge();
		}
		go();
	}
}
