/**
 * The buttons in the bar: every answer to what is being decided, the main one last. Terms on the
 * table are the one exception: each proposal carries its own Agree and Decline (`board/Offer`). Pure.
 */
import type { Action } from '#lib/engine/driftwake.js';
import { ofType } from '../plan.js';
import type { ChooserState, PromptButton } from '../table.types.js';
import type { Answer } from './subject.js';

export type BarDoes =
	/** Sends the move. */
	| { do: 'send'; action: Action }
	/** Takes the move, held for your confirm. */
	| { do: 'press'; action: Action }
	| { do: 'undo' }
	| { do: 'confirm' }
	| { do: 'propose' }
	| { do: 'choose'; chooser: ChooserState };

export type BarButton = BarDoes & {
	label: string;
	short?: string;
	quiet?: boolean;
	off?: boolean;
	/** The roll: the biggest button there is. */
	big?: boolean;
};

export interface BarContext {
	/** The word that sends the move in hand; null with none. */
	confirm: string | null;
	/** A question you opened is up. */
	chooser: boolean;
	/** The moves with what you tapped. */
	subject: Answer[];
	/** The terms on the board name someone; null when you may not propose. */
	terms: boolean | null;
	legal: Action[];
	buttons: PromptButton[];
	/** Who you may hand the floor to. */
	handOn: ChooserState | null;
}

export function barButtons(c: BarContext): BarButton[] {
	if (c.confirm)
		return [
			{ do: 'undo', label: 'Undo', quiet: true },
			{ do: 'confirm', label: c.confirm }
		];
	if (c.chooser) return [{ do: 'undo', label: 'Cancel', quiet: true }];
	if (c.subject.length) return c.subject.map((a) => ({ ...a, do: 'send' }));
	const out: BarButton[] = c.buttons.filter((b) => b.quiet).map((b) => ({ ...b, do: 'press' }));
	const base = ofType(c.legal, 'stayAtBase')[0];
	if (base) out.push({ do: 'press', action: base, label: 'Stay at base', quiet: true });
	if (c.handOn)
		out.push({
			do: 'choose',
			chooser: c.handOn,
			label: 'Hand the floor to…',
			short: 'Hand over',
			quiet: true
		});
	// someone's terms wait for your answer: that button is the loud one
	const answering = c.legal.some((a) => a.type === 'accept' || a.type === 'launch');
	if (c.terms !== null)
		out.push({ do: 'propose', label: 'Propose', off: !c.terms, quiet: answering });
	return [
		...out,
		...c.buttons
			.filter((b) => !b.quiet)
			.map((b): BarButton => ({ ...b, do: 'press', big: b.action.type === 'ready' }))
	];
}
