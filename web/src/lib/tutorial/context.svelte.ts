import { getContext, setContext } from 'svelte';
import type { TutorialGuard } from './types.js';

const KEY = Symbol('agora.tutorial');

/**
 * Reactive bridge between `TutorialSession` (owned by `/tutorial`) and any game's `<Table>` UI.
 * Games that don't run inside a tutorial simply get `null` from `useTutorial()` with zero overhead.
 */
export interface TutorialBridge {
	readonly active: boolean;
	/** Active step's guard, if any (`null` during `explain` or `observe` steps). */
	readonly guard: TutorialGuard | null;
	/** Whether the player may interact with the board right now (`action` steps only). */
	readonly interactive: boolean;
	/** Optional board cell to frame with the camera (e.g. Marchwall `{ x, y }`). */
	readonly focus: { x: number; y: number } | null;
	/** Current spotlight `data-tut` target id, if any. */
	readonly target: string | null;
	/** Report sub-turn UI draft state (e.g. Marchwall draft space/rot/spot) so steps can react. */
	reportDraft(draft: unknown): void;
	/** Surface a gentle nudge when the learner taps outside the guided play. */
	nudge(message?: string): void;
	/** Ends an observe step that has seen all it watched, before a tap is judged. */
	catchUp?(): void;
	/** A refit table reports whether a story is playing (docs/motion.md), so the tutorial waits for it. */
	reportStory?(playing: boolean): void;
}

export function provideTutorial(bridge: TutorialBridge): void {
	setContext(KEY, bridge);
}

export function useTutorial(): TutorialBridge | null {
	return getContext<TutorialBridge | undefined>(KEY) ?? null;
}
