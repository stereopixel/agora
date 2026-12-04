/** What can be tapped on the board, and the move a tap there offers. Pure. */
import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
import { crewOf, faceName, moduleDef } from '../data.js';
import { crewMoves, modeMoves, yardMoves } from '../moves.js';
import { ABILITY_MODULE, abilityLabel, howLabel, ofType, playsOf } from '../plan.js';
import type { ChooserState, TapMode } from '../table.types.js';

/** A card's face, as this seat knows it (its hand, or any public card). */
export function faceOf(
	pub: PublicView | null,
	priv: PrivateView | null,
	card: number
): number | null {
	const h = priv?.hand.find((x) => x.card === card);
	if (h) return h.face;
	for (const p of pub?.players ?? []) {
		const x = p.play.find((y) => y.card === card);
		if (x) return x.face;
	}
	return null;
}

export const jobTargets = (pub: PublicView, legal: Action[], mode: TapMode | null): number[] =>
	pub.board.flatMap((_, slot) => (modeMoves(legal, pub.phase, mode, slot).length ? [slot] : []));

export const yardTargets = (pub: PublicView, legal: Action[], mode: TapMode | null): number[] =>
	pub.yard.flatMap((_, s) => (yardMoves(legal, mode, s).length ? [s] : []));

export const crewTargets = (pub: PublicView, legal: Action[], mode: TapMode | null): number[] =>
	pub.crewRow.filter((c) => crewMoves(legal, mode, c.card).length).map((c) => c.card);

export const mercTargets = (legal: Action[]): number[] => ofType(legal, 'hire').map((a) => a.card);

/** The move a tap on a module in the Yard offers. */
export const yardMove = (legal: Action[], mode: TapMode | null, slot: number): Action | null =>
	yardMoves(legal, mode, slot)[0] ?? null;

/** The move a tap on a crew card for hire offers. */
export const crewMove = (legal: Action[], mode: TapMode | null, card: number): Action | null =>
	crewMoves(legal, mode, card)[0] ?? null;

type Face = (card: number) => number | null;

/** The ways to hire a hand for the job. */
export function mercChoices(
	pub: PublicView,
	legal: Action[],
	card: number,
	face: Face
): ChooserState | null {
	const c = pub.mercRow.find((x) => x.card === card);
	if (!c) return null;
	return {
		title: `Hire ${faceName(c.face)} (${handPrice(pub, c.face)})`,
		choices: ofType(legal, 'hire')
			.filter((a) => a.card === card)
			.map((a) => ({ label: howLabel(c.face, a.how, face), action: a }))
	};
}

/** The ways to play a card of your hand. */
export function cardChoices(
	legal: Action[],
	card: number,
	cardFace: number,
	face: Face
): ChooserState {
	return {
		title: faceName(cardFace),
		choices: playsOf(legal, card).map((a) => ({
			label: howLabel(cardFace, a.how, face),
			action: a
		}))
	};
}

/** What a hired hand costs now (D12.2). */
const handPrice = (pub: PublicView, face: number) =>
	crewOf(face) ? '1 Renown' : `${1 + pub.mercRound + (pub.run?.hired ?? 0)} Scrip`;

/** Every hired hand the Captain's share can pay for. */
export function hireChoices(pub: PublicView, legal: Action[], face: Face): ChooserState {
	return {
		title: 'Hire a hand',
		choices: ofType(legal, 'hire').map((a) => {
			const f = pub.mercRow.find((x) => x.card === a.card)!.face;
			const how = howLabel(f, a.how, face);
			return {
				label: `${faceName(f)}${how === 'Play' ? '' : `: ${how}`}`,
				note: `${handPrice(pub, f)} from your share`,
				face: f,
				action: a
			};
		})
	};
}

/** Everything you can buy now. */
export function buyChoices(pub: PublicView, legal: Action[]): ChooserState {
	return {
		title: 'Buy',
		choices: [
			...ofType(legal, 'buyModule').map((a) => {
				const m = moduleDef(pub.yard[a.slot]!);
				return { label: m.name, note: `${m.cost} Scrip. ${m.text}`, action: a as Action };
			}),
			...ofType(legal, 'buyCrew').map((a) => {
				const f = pub.crewRow.find((x) => x.card === a.card)!.face;
				return {
					label: faceName(f),
					note: `${crewOf(f)?.cost} Scrip`,
					face: f,
					action: a as Action
				};
			})
		]
	};
}

/** Every module ability you may use now. */
export function moduleChoices(legal: Action[], modules: number[]): ChooserState {
	return {
		title: 'Use a module',
		choices: ofType(legal, 'use').map((a) => {
			const m = modules.find((id) => moduleDef(id).ability === ABILITY_MODULE[a.ability.type]);
			return {
				label: `${m !== undefined ? moduleDef(m).name : 'Module'}: ${abilityLabel(a.ability)}`,
				action: a
			};
		})
	};
}
