/**
 * The Riverfolk Expansion's moves on the board: which glades a tap can use for the Lizard Cult's
 * conspiracies and rituals and the Company's funded deeds, and what a tap sends. Pure; the engine
 * checks whatever is sent.
 */
import type { Action, ActionOf, Move } from '#lib/engine/briarwood.js';
import { ofType } from './plan.js';
import type { Mode } from './table.types.js';

type Fund = ActionOf<'fund'>;
const deeds = <T extends Fund['deed']['type']>(legal: Action[], type: T) =>
	ofType(legal, 'fund').filter(
		(a): a is Fund & { deed: Extract<Fund['deed'], { type: T }> } => a.deed.type === type
	);

/** The actions a one-tap mode offers, each with the glade it acts on. */
export function gladeActions(
	legal: Action[],
	mode: Mode | null
): { glade: number; action: Action }[] {
	switch (mode) {
		case 'placeCult':
			return ofType(legal, 'placeCult').map((a) => ({ glade: a.glade, action: a }));
		case 'crusade':
			return ofType(legal, 'crusade')
				.filter((a) => a.step === null)
				.map((a) => ({ glade: a.glade, action: a }));
		case 'convert':
			return ofType(legal, 'convert').map((a) => ({ glade: a.glade, action: a }));
		case 'sanctify':
			return ofType(legal, 'sanctify').map((a) => ({ glade: a.glade, action: a }));
		case 'ritualBuild':
		case 'ritualRecruit': {
			const want = mode === 'ritualBuild' ? 'build' : 'recruit';
			return ofType(legal, 'ritual').flatMap((a) =>
				a.ritual.type === want && 'glade' in a.ritual ? [{ glade: a.ritual.glade, action: a }] : []
			);
		}
		case 'fundRecruit':
			return deeds(legal, 'recruit').map((a) => ({ glade: a.deed.glade, action: a }));
		case 'fundBattle':
			return deeds(legal, 'battle').map((a) => ({ glade: a.deed.glade, action: a }));
		case 'fundPost':
			return deeds(legal, 'post').map((a) => ({ glade: a.deed.glade, action: a }));
		default:
			return [];
	}
}

/** Where a Crusade can start: an Outcast glade with a fight in it, or a way out of it. */
export const crusadeStarts = (legal: Action[]) =>
	new Set(ofType(legal, 'crusade').map((a) => a.step?.from ?? a.glade));
/** The fights a Crusade offers where it starts. */
export const crusadeFights = (legal: Action[], glade: number) =>
	ofType(legal, 'crusade').filter((a) => a.step === null && a.glade === glade);
/** What a planned Crusade can do where it lands: stop there, or fight one of the enemies. */
export function crusadeEnds(legal: Action[], a: Action | null): ActionOf<'crusade'>[] {
	if (a?.type !== 'crusade' || !a.step) return [];
	const { from, to } = a.step;
	const ends = ofType(legal, 'crusade').filter((b) => b.step?.from === from && b.step.to === to);
	return ends.length > 1 ? ends : [];
}

/** The two-tap moves of a mode (a Crusade out of an Outcast glade, a funded move). */
export function stepActions(legal: Action[], mode: Mode | null): { step: Move; action: Action }[] {
	if (mode === 'crusade')
		return ofType(legal, 'crusade').flatMap((a) => (a.step ? [{ step: a.step, action: a }] : []));
	if (mode === 'fundMove')
		return deeds(legal, 'move').map((a) => ({ step: a.deed.step, action: a }));
	return [];
}

/** The plan's move for the step `from` to `to`: the engine's own action for it, if it offers one. */
export function stepChoice(
	legal: Action[],
	mode: Mode | null,
	from: number,
	to: number
): Action | null {
	return (
		stepActions(legal, mode).find((s) => s.step.from === from && s.step.to === to)?.action ?? null
	);
}
