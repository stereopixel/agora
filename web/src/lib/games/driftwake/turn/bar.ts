/**
 * The buttons in the prompt bar: every answer to what is being decided, in that one place, with
 * the main one last. Pure.
 */
import type { Action } from '#lib/engine/driftwake.js';
import { ofType } from '../plan.js';
import type { ChooserState, PromptButton } from '../table.types.js';

export type BarDoes =
	/** Takes the move (held for your confirm unless it is one tap). */
	| { do: 'press'; action: Action }
	| { do: 'undo' }
	| { do: 'confirm' }
	| { do: 'close' }
	| { do: 'compose' }
	| { do: 'propose' }
	| { do: 'choose'; chooser: ChooserState };

export type BarButton = BarDoes & { label: string; quiet?: boolean; off?: boolean; help?: string };

export interface BarContext {
	/** The word that sends the move in hand; null with none. */
	confirm: string | null;
	composing: boolean;
	/** The terms being composed can be proposed. */
	offered: boolean;
	/** A chooser you opened is up. */
	chooser: boolean;
	legal: Action[];
	/** What the prompt offers (`promptButtons`). */
	buttons: PromptButton[];
	variants: (ChooserState & { label: string }) | null;
}

export function barButtons(c: BarContext): BarButton[] {
	if (c.confirm)
		return [
			{ do: 'undo', label: 'Undo', quiet: true },
			{ do: 'confirm', label: c.confirm }
		];
	if (c.composing)
		return [
			{ do: 'close', label: 'Cancel', quiet: true },
			{ do: 'propose', label: 'Propose', off: !c.offered }
		];
	if (c.chooser) return [{ do: 'close', label: 'Cancel', quiet: true }];
	const press = (b: PromptButton): BarButton => ({ ...b, do: 'press' });
	const others: BarButton[] = c.buttons.filter((b) => b.quiet).map(press);
	const base = ofType(c.legal, 'stayAtBase')[0];
	if (base) others.push({ do: 'press', action: base, label: 'Stay at base', quiet: true });
	if (ofType(c.legal, 'propose').length)
		others.push({ do: 'compose', label: 'Propose terms', quiet: true });
	if (c.variants && c.buttons.length)
		others.push({
			do: 'choose',
			chooser: { title: c.variants.title, choices: c.variants.choices },
			label: c.variants.label,
			quiet: true
		});
	return [...others, ...c.buttons.filter((b) => !b.quiet).map(press)];
}
