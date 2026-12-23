/**
 * The step of your turn whose actions are out, for every faction: your side shows that step's
 * actions alone, so what can't be done until later never sits greyed among what can. Pure.
 */
import { isWanderer } from '../data.js';
import type { Faction, PublicView } from '#lib/engine/briarwood.js';

export interface TurnStep {
	id: string;
	/** What the step is called, over its actions. */
	label: string;
	/** How many actions it has left, where it counts them. */
	left?: number;
}

/** Where your turn is; null between steps with actions of their own, and on another's turn. */
export function stepOf(pub: PublicView, me: number): TurnStep | null {
	const t = pub.turn;
	const f = pub.players[me]?.faction;
	if (!t || !f || t.seat !== me || pub.phase.type !== 'playing') return null;
	const s = t.stage;
	const at = (type: 'dawn' | 'dusk', step: number) => s.type === type && s.step === step;
	const day = s.type === 'day';
	if (f === 'alliance') {
		if (at('dawn', 0)) return { id: 'rise', label: 'Uprising' };
		if (at('dawn', 1)) return { id: 'stir', label: 'Unrest' };
		if (at('dusk', 0))
			return {
				id: 'raids',
				label: 'Night raids',
				left: Math.max(0, (pub.alliance?.captains ?? 0) - t.actions)
			};
		return day ? { id: 'day', label: 'Your Day' } : null;
	}
	if (f === 'cult') {
		if (s.type === 'dawn') return { id: 'conspire', label: 'Conspiracies' };
		if (!day) return null;
		return shownCards(pub)
			? { id: 'rites', label: 'Rituals' }
			: { id: 'reveal', label: 'Your Day' };
	}
	if (f === 'duchy') {
		if (!day || !pub.duchy) return null;
		const d = pub.duchy;
		if (d.step === 0)
			return { id: 'assembly', label: 'Assembly', left: Math.max(0, 2 - d.assembly) };
		return d.step === 1 ? { id: 'parliament', label: 'Parliament' } : { id: 'sway', label: 'Sway' };
	}
	if (f === 'corvid') {
		if (s.type === 'dawn') return { id: 'birdsong', label: 'Dawn' };
		if (at('dusk', 0)) return { id: 'day', label: 'Exert', left: 1 };
		return day ? { id: 'day', label: 'Your Day', left: t.actions } : null;
	}
	if (f === 'company') {
		if (at('dusk', 0)) return { id: 'prices', label: 'Prices' };
		return day ? { id: 'day', label: 'Your Day' } : null;
	}
	if (isWanderer(f)) {
		if (at('dawn', 1)) return { id: 'slink', label: 'A free step' };
		return day ? { id: 'day', label: 'Your Day' } : null;
	}
	return day
		? { id: 'day', label: 'Your Day', left: f === 'marquise' ? t.actions : undefined }
		: null;
}

/** What your side says between your turns: how the turn goes, in one line. */
export const TURN_PLAN: Record<Faction, string> = {
	marquise: 'Timber at Dawn. Then craft, and three actions.',
	eyrie: 'Add to the Edict, craft, then carry out every card in it.',
	alliance: 'Uprisings and unrest at Dawn, then craft and train, then night raids.',
	vagabond: 'Refresh items, slip one step, then exhaust items to act.',
	vagabond2: 'Refresh items, slip one step, then exhaust items to act.',
	cult: 'Acolytes act in Outcast glades. Then reveal cards for rituals, then craft.',
	company: 'Score from funds at Dawn. Then spend or commit them, and set prices.',
	corvid: 'Craft, flip plots and recruit at Dawn. Then three actions.',
	duchy: 'Two Assembly actions, then your ministers act, then sway another.'
};

/** The Cult has shown its cards this Day: only rituals are left (RV10.5). */
export const shownCards = (pub: PublicView) =>
	(pub.cult?.revealed.length ?? 0) + (pub.cult?.used.length ?? 0) > 0;
