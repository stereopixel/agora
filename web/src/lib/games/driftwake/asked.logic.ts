/** The choosers the table waits on. Pure. */
import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
import { RULES, crewOf, faceName, shipPartDef } from './data.js';
import { howLabel, ofType } from './plan.js';
import { split } from './objectives.js';
import type { ChooserState, PromptButton } from './table.types.js';

type Run = NonNullable<PublicView['run']>;
type Prompt = Run['prompts'][number];

export interface AskedCtx {
	pub: PublicView;
	priv: PrivateView;
	mine: PublicView['players'][number] | undefined;
	legal: Action[];
	prompt: Prompt | null;
	myPrompt: boolean;
	faceOf: (card: number) => number | null;
}

/** A question's ways to pick (the board lists them) and its "no" (a button in the prompt bar). */
export function answers(asked: ChooserState | null): {
	list: ChooserState | null;
	buttons: PromptButton[];
} {
	if (!asked) return { list: null, buttons: [] };
	const choices = asked.choices.filter((c) => !c.no);
	const buttons = asked.choices
		.filter((c) => c.no)
		.map((c) => ({ label: c.label, action: c.action, quiet: choices.length > 0 }));
	return { list: choices.length ? { ...asked, choices } : null, buttons };
}

/** Choosers the table waits on (not opened by a tap). */
export function askedChooser({
	pub,
	priv,
	mine,
	legal,
	prompt,
	myPrompt,
	faceOf
}: AskedCtx): ChooserState | null {
	const keep = ofType(legal, 'keepObjectives');
	if (keep.length) {
		const offered = keep.map((a) => a.drop);
		return {
			title: `Which ${offered.length > 2 ? 'objectives do' : 'objective do'} you keep?`,
			choices: keep.map((a) => {
				const { kept, dropped } = split(priv.objectives, offered, a.drop);
				const texts = kept.map((d) => (kept.length > 1 ? `${d.name}: ${d.text}` : d.text));
				return {
					label: `Keep ${kept.map((d) => d.name).join(' and ')}`,
					note: [...texts, `Puts back ${dropped?.name ?? 'the other'}.`].join(' '),
					action: a
				};
			})
		};
	}
	if (myPrompt && prompt) {
		const picks = ofType(legal, 'pick');
		const trash = ofType(legal, 'trash');
		if (prompt.type === 'pell')
			return {
				title: 'Pell Ostrin: trash a card?',
				choices: trash.map((a) => ({
					label: a.card ? 'Trash it' : 'Trash nothing',
					face: a.card?.face,
					no: !a.card,
					action: a
				}))
			};
		const title =
			prompt.type === 'peek'
				? 'Tamsin Rook: play one free'
				: prompt.type === 'search'
					? 'Lio Brand: play one from your deck'
					: 'Cobb Varga: a Damage card as 5?';
		return {
			title,
			choices: picks.map((a) => {
				const how = a.card ? howLabel(a.card.face, a.how, faceOf) : '';
				return {
					label: a.card
						? how === 'Play'
							? prompt.type === 'cobb'
								? 'Play it as Damage 5'
								: 'Play it free'
							: how
						: 'Neither is a Damage card',
					face: a.card?.face,
					no: !a.card,
					action: a
				};
			})
		};
	}
	// D8.2: a bonus card comes from the ship part or the crew deck, then is kept or put back.
	const decks = ofType(legal, 'bonusDeck');
	if (decks.length)
		return {
			title: 'Your bonus card: from which deck?',
			choices: decks.map((a) => ({
				label: a.crew ? 'The crew deck' : 'The ship part deck',
				note: a.crew
					? `Its top card: a crew card for your deck (${pub.crewLeft} left).`
					: `A random ship part to install (${pub.shipPartsLeft} left).`,
				action: a
			}))
		};
	const keeps = ofType(legal, 'bonusKeep');
	if (keeps.length && pub.bonus) {
		const [, m, c] = pub.bonus;
		const what = m !== null ? shipPartDef(m).name : c ? faceName(c.face) : 'it';
		return {
			title: `Keep ${what}?`,
			choices: keeps
				.sort((a, b) => Number(b.keep) - Number(a.keep))
				.map((a) => ({
					label: a.keep ? `Keep ${what}` : 'Put it back',
					note: a.keep
						? m !== null
							? shipPartDef(m).text
							: c
								? (crewOf(c.face)?.text ?? undefined)
								: undefined
						: 'Under its deck.',
					face: !a.keep || m !== null ? undefined : c?.face,
					no: !a.keep,
					action: a
				}))
		};
	}
	const remove = ofType(legal, 'remove');
	if (remove.length && mine)
		return {
			title: 'A fifth ship part: remove one',
			choices: remove.map((a) => ({
				label: `Remove ${shipPartDef(mine.shipParts[a.shipPart]).name}`,
				note: shipPartDef(mine.shipParts[a.shipPart]).text,
				action: a
			}))
		};
	const claims = ofType(legal, 'claim');
	if (claims.length)
		return {
			title: 'Claim objectives',
			choices: claims.map((a) => ({
				label: a.cards.length
					? `Claim ${a.cards.map((c) => RULES.objectives[c.face - 200]?.name).join(' and ')}`
					: 'Claim none',
				note: a.cards.length ? `+${a.cards.length} Prestige` : undefined,
				no: !a.cards.length,
				action: a
			}))
		};
	return null;
}
