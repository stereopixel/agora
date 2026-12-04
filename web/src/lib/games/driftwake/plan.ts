/**
 * The table's reading of the legal moves (pure): which cards can be played and how, each way in
 * words, the module abilities that can be used, and a job's terms. The table never works out
 * legality itself; it only names what the engine allows.
 */
import type {
	Ability,
	Action,
	ActionOf,
	How,
	PublicView,
	Share,
	Shown
} from '#lib/engine/driftwake.js';
import { KIND_NAME, REQ_NAME, crewOf, faceName, job, moduleDef } from './data.js';

export function ofType<T extends Action['type']>(legal: Action[], t: T): ActionOf<T>[] {
	return legal.filter((a): a is ActionOf<T> => a.type === t);
}

/** The ways the engine allows to play this hand card. */
export function playsOf(legal: Action[], card: number): ActionOf<'play'>[] {
	return ofType(legal, 'play').filter((a) => a.card.card === card);
}

/**
 * One way of playing `face`, in words: "Play", "as Damage", "+1 Action", "trash Miss", "negate
 * die 2"… `faces` names other cards (a retrieved crew card).
 */
export function howLabel(
	face: number,
	how: How,
	faces: (card: number) => number | null = () => null
): string {
	const parts: string[] = [];
	const ability = crewOf(face)?.ability;
	if (how.req) parts.push(`${REQ_NAME[how.req]} need ${ability === 'miraSelk' ? 1 : 2} less`);
	if (how.alt) {
		if (ability === 'hobDarrow') parts.push('+1 Action instead of a card');
		else if (ability === 'tessHallam') parts.push('Shield need 2 less');
		else if (ability === 'ruckDunmore') parts.push('as a Shield');
		else parts.push('the other way');
	} else if (ability === 'ruckDunmore') parts.push('as Damage 2');
	else if (ability === 'hobDarrow') parts.push('+1 Card');
	else if (ability === 'tessHallam') parts.push('negate 2 peril');
	if (how.die !== null) parts.push(`negate die ${how.die + 1}`);
	if (how.dice.length) parts.push(`re-roll ${how.dice.map((d) => d + 1).join(', ')}`);
	if (how.trash) parts.push(`trash ${faceName(how.trash.face)}`);
	if (how.cards.length) parts.push(`swap ${how.cards.map((c) => faceName(c.face)).join(', ')}`);
	if (how.crew !== null) {
		const f = faces(how.crew);
		parts.push(`take back ${f === null ? 'a crew card' : faceName(f)}`);
	}
	if (how.ram) parts.push('as Damage 3 (Quantum Ram)');
	const s = parts.join(', ');
	return s ? s[0].toUpperCase() + s.slice(1) : 'Play';
}

/** The module a `use` ability belongs to, by the engine's ability name. */
export const ABILITY_MODULE: Record<Ability['type'], string> = {
	shadeBattery: 'shadeBattery',
	patchWall: 'patchWall',
	twinPress: 'twinPress',
	overcharge: 'overchargeCell',
	slugDriver: 'slugDriver',
	twinTurrets: 'twinTurrets',
	relayStack: 'relayStack',
	hiveRack: 'hiveRack',
	graftHull: 'graftHull',
	mirrorBay: 'mirrorBay',
	chaser: 'chaser'
};

const cardsOf = (a: Ability): Shown[] =>
	'cards' in a ? a.cards : 'card' in a && typeof a.card === 'object' ? [a.card] : [];

/** One use of a module, in words: "discard Miss, Miss" or "as Shield". */
export function abilityLabel(a: Ability): string {
	const cards = cardsOf(a).map((c) => faceName(c.face));
	switch (a.type) {
		case 'twinPress':
			return `${cards.join(' + ')} as a ${KIND_NAME[a.kind]}`;
		case 'mirrorBay':
			return `play again: ${howLabel(0, a.how) === 'Play' ? 'as before' : howLabel(0, a.how)}`;
		default:
			return cards.length ? `discard ${cards.join(', ')}` : 'use';
	}
}

/** The installed modules that can be used now, each with its uses. */
export function abilities(
	legal: Action[],
	modules: number[]
): { module: number; uses: ActionOf<'use'>[] }[] {
	const uses = ofType(legal, 'use');
	return modules
		.map((m) => ({
			module: m,
			uses: uses.filter((u) => ABILITY_MODULE[u.ability.type] === moduleDef(m).ability)
		}))
		.filter((x) => x.uses.length > 0);
}

// ---- Terms (D5.1) ------------------------------------------------------------------------------

export type Part = 'renown' | 'scrip' | 'bonus' | 'dice';
export const PARTS: Part[] = ['renown', 'scrip', 'bonus', 'dice'];

/** What the job pays and rolls, to share out. */
export function totals(jobId: number): Record<Part, number> {
	const j = job(jobId);
	return { renown: j.renown, scrip: j.scrip, bonus: j.bonus, dice: j.dice };
}

/** What is not shared out yet (negative: shared out twice). */
export function unassigned(jobId: number, shares: Share[]): Record<Part, number> {
	const t = totals(jobId);
	for (const s of shares) for (const p of PARTS) t[p] -= s[p];
	return t;
}

/** Terms the engine takes: every part shared out exactly, at least one ally, the Captain named. */
export function termsReady(jobId: number, shares: Share[], captain: number): boolean {
	const u = unassigned(jobId, shares);
	return (
		PARTS.every((p) => u[p] === 0) && shares.length >= 2 && shares.some((s) => s.seat === captain)
	);
}

/** A starting point: the Captain keeps everything, each named ally gets a Scrip if there is one. */
export function startTerms(jobId: number, captain: number, allies: number[]): Share[] {
	const t = totals(jobId);
	const out: Share[] = [{ seat: captain, ...t }];
	for (const seat of allies) {
		const s: Share = { seat, renown: 0, scrip: 0, bonus: 0, dice: 0 };
		if (out[0].scrip > 0) {
			s.scrip = 1;
			out[0].scrip -= 1;
		}
		out.push(s);
	}
	return out;
}

/** A share in words: "2 Renown, 3 Scrip, 1 die". */
export function shareText(s: Share): string {
	const parts = [];
	if (s.renown) parts.push(`${s.renown} Renown`);
	if (s.scrip) parts.push(`${s.scrip} Scrip`);
	if (s.bonus) parts.push(`${s.bonus} bonus`);
	if (s.dice) parts.push(`${s.dice} ${s.dice === 1 ? 'die' : 'dice'}`);
	return parts.join(', ') || 'nothing';
}

/** The job being negotiated or flown. */
export function currentJob(pub: PublicView): number | null {
	if (pub.run) return pub.run.job;
	if (pub.negotiating !== null) return pub.board[pub.negotiating];
	return null;
}
