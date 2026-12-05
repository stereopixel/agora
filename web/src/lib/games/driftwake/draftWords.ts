/** The pieces a move waiting for your confirm is worded from (`draft.ts`). Pure. */
import { type ObjectiveView, type PublicView, type Share } from '#lib/engine/driftwake.js';
import {
	KIND_NAME,
	KIND_TEXT,
	REQS,
	REQ_NAME,
	RULES,
	crewOf,
	contract,
	kindOf,
	shipPartDef
} from './data.js';
import { currentContract, shareText } from './plan.js';

export interface Description {
	title: string;
	lines: string[];
	/** The sending button's word. */
	confirm: string;
}

export interface DraftContext {
	pub: PublicView;
	me: number;
	name: (seat: number) => string;
	/** A card's face, as far as this seat knows it. */
	face: (card: number) => number | null;
	/** Your held objectives. */
	objectives: ObjectiveView[];
	/** The objective cards you may put back now. */
	offered?: number[];
}

export const say = (title: string, confirm: string, ...lines: (string | false)[]): Description => ({
	title,
	confirm,
	lines: lines.filter((l): l is string => !!l)
});

export function needs(id: number): string {
	const j = contract(id);
	const parts = REQS.flatMap((r, i) => (j.need[i] ? [`${j.need[i]} ${REQ_NAME[r]}`] : []));
	return parts.length ? `Needs ${parts.join(', ')}.` : 'Needs nothing.';
}

/** The dice and what they may cost, from the faces on a hazard die (D1.6). */
export function odds(dice: number): string {
	if (!dice) return 'No hazard dice.';
	const faces = RULES.dieFaces;
	const mean = (faces.reduce((a, b) => a + b, 0) / faces.length) * dice;
	const worst = Math.max(...faces) * dice;
	return `${dice} hazard ${dice === 1 ? 'die' : 'dice'}: ${mean} hazard on average, ${worst} at worst.`;
}

export const fullSockets = (c: DraftContext) =>
	c.pub.players[c.me].shipParts.length >= RULES.sockets;
export const socketsLine = `All ${RULES.sockets} sockets are full: you will remove one.`;

export function added(id: number): string | false {
	const m = shipPartDef(id);
	return (
		m.adds.length > 0 && `Adds ${m.adds.map((k) => KIND_NAME[k]).join(', ')} to your discard pile.`
	);
}

export const left = (c: DraftContext, cost: number) => c.pub.players[c.me].credits - cost;
export const spend = (c: DraftContext, cost: number) =>
	`Costs ${cost} Credits, leaving ${left(c, cost)}.`;

export const cardText = (face: number | null): string | false => {
	if (face === null) return false;
	const k = kindOf(face);
	return k ? KIND_TEXT[k] : (crewOf(face)?.text ?? false);
};

export const who = (c: DraftContext, seat: number) => (seat === c.me ? 'You' : c.name(seat));
export const shareLines = (c: DraftContext, shares: Share[]) =>
	shares.map((s) => `${who(c, s.seat)}: ${shareText(s)}.`);

export const contractName = (pub: PublicView) => {
	const id = currentContract(pub);
	return id === null ? 'the contract' : contract(id).name;
};

export const crewIn = (c: DraftContext, card: number) =>
	[...c.pub.crewRow, ...c.pub.mercRow].find((x) => x.card === card)?.face ?? null;
