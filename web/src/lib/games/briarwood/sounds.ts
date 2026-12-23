/**
 * What Briarwood sounds like, from the public event list only, so every seat hears the same woods:
 * the one sound of each happening, played by its story step (`story.ts`). Boots in leaves, mallets
 * on timber, blades, a horn, paper and a small bell; nothing of a card table's chips. Yours is full
 * volume and centred; the others' are quieter and panned. A card that changes hands face down
 * sounds like any other.
 */
import { outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { Event } from '#lib/engine/briarwood.js';
import type { BriarwoodSound } from './sound-ids.js';

/** Briarwood's own pack (besides the shared `ui` one). */
export const PACK = 'briarwood';

type Kind = Event['type'];
const SOUND: Partial<Record<Kind, BriarwoodSound>> = {
	moved: 'briarwood.march',
	wandered: 'briarwood.march',
	rolled: 'briarwood.clash',
	ambushed: 'briarwood.ambush',
	uprising: 'briarwood.uprising',
	explored: 'briarwood.find',
	quest: 'briarwood.find',
	disgraced: 'briarwood.fall',
	failed: 'briarwood.fall',
	scorched: 'briarwood.fall',
	battle: 'briarwood.horn',
	dominance: 'briarwood.decree',
	coalition: 'briarwood.decree',
	lord: 'briarwood.decree',
	edict: 'briarwood.page',
	crafted: 'briarwood.craft',
	drew: 'briarwood.page',
	took: 'briarwood.page',
	supporter: 'briarwood.page',
	robbed: 'briarwood.page',
	aided: 'briarwood.page',
	discarded: 'briarwood.page',
	revealed: 'briarwood.page',
	swayed: 'briarwood.page',
	captain: 'briarwood.set',
	flipped: 'briarwood.ambush',
	exposed: 'briarwood.find'
};

/** The one sound of an event; null when its step is told by another's. */
export function eventCue(e: Event, me: number, seats: number): Cue | null {
	const seat =
		'seat' in e ? e.seat : e.type === 'battle' ? e.attacker : e.type === 'robbed' ? e.thief : me;
	const id =
		e.type === 'placed' ? (e.building ? 'briarwood.build' : 'briarwood.set') : SOUND[e.type];
	return id ? { id, ...voiceOf(seat, me, seats) } : null;
}

/** The end: a win for your seat, else a loss. */
export const endCue = (rank: number | undefined): Cue => outcomeCue(rank === 1);
