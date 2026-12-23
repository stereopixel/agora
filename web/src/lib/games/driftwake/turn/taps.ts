/** The ways to play a card, hire a hand or use a ship part, as a question. Pure. */
import type { Action, PrivateView, PublicView } from '#lib/engine/driftwake.js';
import { crewOf, faceName, shipPartDef } from '../data.js';
import { abilities, abilityLabel, howLabel, ofType, playsOf } from '../plan.js';
import type { ChooserState } from '../table.types.js';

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

type Face = (card: number) => number | null;
const ask = (what: string, n: number) => (n > 1 ? `${what}: which way?` : what);

/** What a hired hand costs now (D12.2). */
export const handPrice = (pub: PublicView, face: number) =>
	crewOf(face)
		? { prestige: 1, credits: 0 }
		: { prestige: 0, credits: 1 + pub.mercRound + (pub.run?.hired ?? 0) };

export function mercChoices(
	pub: PublicView,
	legal: Action[],
	card: number,
	face: Face
): ChooserState {
	const f = pub.mercRow.find((x) => x.card === card)?.face ?? 0;
	const ways = ofType(legal, 'hire').filter((a) => a.card === card);
	return {
		title: ask(`Hire ${faceName(f)}`, ways.length),
		choices: ways.map((a) => ({ label: howLabel(f, a.how, face), action: a }))
	};
}

export function cardChoices(legal: Action[], card: number, f: number, face: Face): ChooserState {
	const ways = playsOf(legal, card);
	return {
		title: ask(`Play ${faceName(f)}`, ways.length),
		choices: ways.map((a) => ({ label: howLabel(f, a.how, face), action: a }))
	};
}

/** The uses of one installed ship part (by its id). */
export function partChoices(legal: Action[], shipParts: number[], id: number): ChooserState {
	const uses = abilities(legal, shipParts).find((x) => x.shipPart === id)?.uses ?? [];
	const word = (s: string) => s[0].toUpperCase() + s.slice(1);
	return {
		title: ask(`Use ${shipPartDef(id).name}`, uses.length),
		sub: uses.length > 1 ? shipPartDef(id).text : undefined,
		choices: uses.map((a) => ({ label: word(abilityLabel(a.ability)), action: a }))
	};
}
