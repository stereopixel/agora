/** The choosers the table waits on. Pure. */
import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
import { RULES, faceName, shipPartDef } from './data.js';
import { howLabel, ofType } from './plan.js';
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
	if (keep.length)
		return {
			title: `Keep ${keep.length - 1} of ${keep.length} objectives`,
			sub: 'Tap the one to put back. Each you meet is worth 1 Prestige.',
			choices: keep.map((a) => {
				const id = priv.objectives.find((o) => o.card === a.drop)?.id;
				return {
					label: `Put ${id === undefined ? 'it' : RULES.objectives[id].name} back`,
					objective: id,
					action: a
				};
			})
		};
	if (myPrompt && prompt) {
		const picks = ofType(legal, 'pick');
		const trash = ofType(legal, 'trash');
		if (prompt.type === 'pell')
			return {
				title: 'Pell Ostrin: trash a card?',
				sub: 'It leaves your deck for good.',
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
			sub: 'You see it before you decide to keep it.',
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
			sub: m !== null ? 'It goes on your ship.' : 'It joins your discard pile.',
			choices: [...keeps]
				.sort((a, b) => Number(b.keep) - Number(a.keep))
				.map((a) => ({
					label: a.keep ? `Keep ${what}` : 'Put it back',
					face: a.keep ? c?.face : undefined,
					part: a.keep ? (m ?? undefined) : undefined,
					no: !a.keep,
					action: a
				}))
		};
	}
	const remove = ofType(legal, 'remove');
	if (remove.length && mine)
		return {
			title: 'Your sockets are full: remove one part',
			sub: 'It leaves the game. The cards it added stay in your deck.',
			choices: remove.map((a) => ({
				label: `Remove ${shipPartDef(mine.shipParts[a.shipPart]).name}`,
				part: mine.shipParts[a.shipPart],
				action: a
			}))
		};
	const claims = ofType(legal, 'claim');
	if (claims.length)
		return {
			title: 'You met an objective',
			sub: 'Claim it now, or it must be met again.',
			choices: claims.map((a) => ({
				label: a.cards.length
					? `Claim ${a.cards.map((c) => RULES.objectives[c.face - 200]?.name).join(' and ')}`
					: claims.length > 1
						? 'Claim none'
						: 'Go on',
				note: a.cards.length ? `+${a.cards.length} Prestige` : undefined,
				objective: a.cards.length === 1 ? a.cards[0].face - 200 : undefined,
				no: !a.cards.length,
				action: a
			}))
		};
	return null;
}
