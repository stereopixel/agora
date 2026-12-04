/**
 * What a planned move costs beyond what it says: dice and extra hits (RULES.md R4.3), an outcry
 * owed to the Alliance (R8.2.6), a faction turning Hostile to the Vagabond (R9.2.9.III). Pure,
 * over the public view; the engine applies the rules, this only warns of them.
 */
import type { Faction, Move, PublicView } from '#lib/engine/briarwood.js';
import { FACTION_SHORT, SUIT_NAME, WARRIOR_IDX } from './data.js';

const factionAt = (pub: PublicView, seat: number) => pub.players[seat]?.faction ?? null;
const restless = (pub: PublicView, g: number) => pub.glades[g].tokens.includes('unrest');
const warriors = (pub: PublicView, f: Faction, g: number) => {
	const i = WARRIOR_IDX[f];
	return i === undefined ? 0 : pub.glades[g].warriors[i];
};
const STANDING_IDX: Partial<Record<Faction, 0 | 1 | 2>> = { marquise: 0, eyrie: 1, alliance: 2 };

const regard = (pub: PublicView, f: Faction) => {
	const i = STANDING_IDX[f];
	return i === undefined ? null : (pub.vagabond?.standing[i] ?? null);
};

/** Whether a faction Hostile to the Vagabond has warriors in `g`: moving there takes more boots. */
export function hostileGround(pub: PublicView, g: number): Faction[] {
	return (['marquise', 'eyrie', 'alliance'] as const).filter(
		(f) => regard(pub, f) === 'hostile' && warriors(pub, f, g) > 0
	);
}

const hostileWarning = (f: Faction) =>
	`Warning: removing a warrior turns the ${FACTION_SHORT[f]} Hostile. Moving into their warriors then takes a second boots.`;

const outcryIfRemoved = (pub: PublicView, g: number) =>
	`Remove the unrest and you owe the Alliance a ${SUIT_NAME[pub.glades[g].suit]} or Bird card.`;

/** What attacking `defender` in `g` should say before it is confirmed. */
export function battleNotes(pub: PublicView, me: number, g: number, defender: number): string[] {
	const mine = factionAt(pub, me);
	const theirs = factionAt(pub, defender);
	if (!mine || !theirs) return [];
	const out: string[] = [
		theirs === 'alliance'
			? 'Two dice (0–3): the Alliance deals the higher, you the lower.'
			: 'Two dice (0–3): you deal the higher, they the lower.',
		mine === 'vagabond'
			? 'Your rolled hits can’t exceed your undamaged swords (allies add theirs).'
			: 'Rolled hits can’t exceed a side’s warriors there.'
	];
	const swordless =
		theirs === 'vagabond' && !pub.vagabond?.items.some((i) => i.item === 'sword' && !i.damaged);
	if (swordless || (theirs !== 'vagabond' && !warriors(pub, theirs, g)))
		out.push('They are defenceless: you deal 1 extra hit.');
	if (mine === 'eyrie' && pub.eyrie?.lord === 'marshal') out.push('Marshal: you deal 1 extra hit.');
	const pieces = pub.glades[g];
	if (pieces.buildings.length || pieces.tokens.length)
		out.push('Each enemy building or token you remove scores 1.');
	if (mine === 'vagabond' && theirs !== 'vagabond') {
		if (regard(pub, theirs) === 'hostile')
			out.push(`The ${FACTION_SHORT[theirs]} are Hostile: each piece of theirs removed scores.`);
		else if (warriors(pub, theirs, g)) out.push(hostileWarning(theirs));
	}
	if (mine !== 'alliance' && theirs === 'alliance' && restless(pub, g))
		out.push(outcryIfRemoved(pub, g));
	return out;
}

/** Moving warriors into unrest owes the Alliance a card. */
export function moveNotes(pub: PublicView, me: number, moves: Pick<Move, 'to'>[]): string[] {
	const mine = factionAt(pub, me);
	if (mine === 'alliance' || mine === 'vagabond') return [];
	return [...new Set(moves.map((m) => m.to))]
		.filter((g) => restless(pub, g))
		.map(
			(g) =>
				`Warning: glade ${g + 1} has unrest. Moving in, you owe the Alliance a ${SUIT_NAME[pub.glades[g].suit]} or Bird card (or show your hand).`
		);
}

/** What the pawn's step into `g` costs and sets off. `allies` walk with it. */
export function walkNotes(
	pub: PublicView,
	g: number,
	free: boolean,
	allies: Faction | null
): string[] {
	const out: string[] = [];
	const hostile = hostileGround(pub, g);
	const who = hostile.map((f) => FACTION_SHORT[f]).join(' and ');
	if (!free)
		out.push(hostile.length ? `Exhausts 2 boots: Hostile ${who} are there.` : 'Exhausts boots.');
	if (allies && allies !== 'alliance' && restless(pub, g))
		out.push(`Unrest there: the ${FACTION_SHORT[allies]} owe the Alliance a card.`);
	return out;
}

/** What striking a piece of `target` sets off. */
export function strikeNotes(pub: PublicView, target: number, piece: string, g: number): string[] {
	const f = factionAt(pub, target);
	if (!f) return [];
	const out: string[] = [];
	if (piece === 'warrior' && regard(pub, f) !== 'hostile') out.push(hostileWarning(f));
	if (piece === 'unrest') out.push(outcryIfRemoved(pub, g));
	return out;
}
