import type { Action } from '#lib/engine/driftwake.js';

/** One way to answer a question on the board. */
export interface Choice {
	label: string;
	note?: string;
	/** The card it is about, drawn with its text on it. */
	face?: number;
	/** The ship part it is about. */
	part?: number;
	/** The objective it is about. */
	objective?: number;
	/** Turning the question down: it sits in the bar (`answers`). */
	no?: boolean;
	action: Action;
}
/** A question with several answers, asked on the board. */
export interface ChooserState {
	title: string;
	sub?: string;
	choices: Choice[];
}
/** A move waiting to be confirmed. */
export interface Draft {
	action: Action;
	/** What it was about when drafted (`standing.ts`): it falls if that changes. */
	standing: string;
}
export interface PromptButton {
	label: string;
	action: Action;
	quiet?: boolean;
}
