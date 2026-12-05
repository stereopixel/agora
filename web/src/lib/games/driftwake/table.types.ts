import type { Action } from '#lib/engine/driftwake.js';

/** One way to do a move, shown in a chooser in place of your hand. */
export interface Choice {
	label: string;
	note?: string;
	face?: number;
	/** Turning the question down: asked, it sits in the prompt bar (`answers`). */
	no?: boolean;
	action: Action;
}
export interface ChooserState {
	title: string;
	choices: Choice[];
}
/** A move waiting to be confirmed. */
export interface Draft {
	action: Action;
	/** What it was about when drafted (`draft.ts`): it falls if that changes. */
	standing: string;
}
/** What a tap on a contract or in the Armory does. */
export type TapMode = 'solo' | 'negotiate' | 'swap' | 'swapArmory' | 'clear';
export interface PromptButton {
	label: string;
	action: Action;
	quiet?: boolean;
}
