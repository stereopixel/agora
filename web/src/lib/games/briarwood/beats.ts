/**
 * Made-up moments for the design page's `bw-beat-*` states (`design/mock.ts`): the events the engine
 * would log, in its order, on the woods of a real four-player game (seats: the Marquise, the Eyrie,
 * you the Vagabond, the Alliance), and the woods as they leave them. Pure.
 */
import type { Event, GladeView, PublicView } from '#lib/engine/briarwood.js';
import { woodsAfter } from './held.js';

export const BEATS = {
	battle: 'a battle and its losses',
	raid: 'the Alliance defends: the higher die is its',
	ambush: 'an ambush, then the dice',
	vagabond: 'your own battle: items damaged',
	quiet: 'a battle with no hits',
	uprising: 'an uprising'
} as const;
export type Beat = keyof typeof BEATS;

const fell = (
	glade: number,
	faction: Extract<Event, { type: 'removed' }>['faction'],
	warriors: number,
	buildings: Extract<Event, { type: 'removed' }>['buildings'] = [],
	tokens: Extract<Event, { type: 'removed' }>['tokens'] = []
): Event => ({ type: 'removed', glade, faction, warriors, buildings, tokens });
const scored = (seat: number, points: number): Event => ({ type: 'scored', seat, points });

/** What each starts from: warriors put in a glade (marquise, eyrie, alliance), or pieces. */
type Setting = Record<
	number,
	{ warriors?: [number, number, number] } & Partial<Omit<GladeView, 'warriors'>>
>;
const MOMENTS: Record<Beat, { woods?: Setting; events: Event[] }> = {
	battle: {
		woods: { 10: { warriors: [3, 0, 0] }, 11: { warriors: [0, 1, 0] } },
		events: [
			{ type: 'moved', seat: 0, from: 10, to: 11, count: 3 },
			{ type: 'battle', glade: 11, attacker: 0, defender: 1 },
			{ type: 'rolled', dice: [2, 3], attacker: 3, defender: 1 },
			fell(11, 'marquise', 1),
			fell(11, 'eyrie', 1, ['eyrie']),
			scored(0, 1),
			{ type: 'drew', seat: 3, count: 2 },
			{ type: 'robbed', thief: 2, victim: 1 }
		]
	},
	raid: {
		woods: { 1: { warriors: [2, 0, 1], buildings: [], tokens: ['unrest'] } },
		events: [
			{ type: 'battle', glade: 1, attacker: 0, defender: 3 },
			{ type: 'rolled', dice: [1, 3], attacker: 1, defender: 1 },
			fell(1, 'marquise', 1),
			fell(1, 'alliance', 1),
			{ type: 'battle', glade: 1, attacker: 0, defender: 3 },
			{ type: 'rolled', dice: [0, 2], attacker: 0, defender: 0 },
			fell(1, 'alliance', 0, [], ['unrest']),
			scored(0, 1)
		]
	},
	ambush: {
		woods: { 6: { warriors: [3, 2, 0] } },
		events: [
			{ type: 'battle', glade: 6, attacker: 0, defender: 1 },
			{ type: 'ambushed', seat: 1, foiled: false },
			fell(6, 'marquise', 2),
			{ type: 'rolled', dice: [3, 0], attacker: 1, defender: 0 },
			fell(6, 'eyrie', 1)
		]
	},
	vagabond: {
		woods: { 7: { warriors: [1, 0, 0], buildings: ['workshop'] } },
		events: [
			{ type: 'battle', glade: 7, attacker: 2, defender: 0 },
			{ type: 'rolled', dice: [2, 1], attacker: 2, defender: 1 },
			{ type: 'damaged', count: 1 },
			fell(7, 'marquise', 1, ['workshop']),
			scored(2, 1),
			{ type: 'regard', faction: 'marquise', standing: 'hostile' },
			scored(2, 1)
		]
	},
	quiet: {
		events: [
			{ type: 'battle', glade: 9, attacker: 1, defender: 0 },
			{ type: 'rolled', dice: [0, 0], attacker: 0, defender: 0 }
		]
	},
	uprising: {
		woods: { 5: { warriors: [1, 0, 0], buildings: ['mill'] } },
		events: [
			{ type: 'uprising', seat: 3, glade: 5 },
			fell(5, 'marquise', 1, ['mill']),
			scored(3, 1),
			{ type: 'placed', seat: 3, glade: 5, building: 'den', token: null, warriors: 1 },
			{ type: 'supporter', seat: 3 }
		]
	}
};

export function beatViews(kind: Beat, pub: PublicView): { before: PublicView; after: PublicView } {
	const { woods = {}, events } = MOMENTS[kind];
	const before: PublicView = {
		...pub,
		glades: pub.glades.map((g, i) => {
			const w = woods[i];
			if (!w) return g;
			const [m = 0, e = 0, a = 0] = w.warriors ?? g.warriors;
			return { ...g, ...w, warriors: [m, e, a, 0, 0, 0, 0, 0, 0] };
		})
	};
	const after: PublicView = {
		...before,
		seq: before.seq + 1,
		logged: before.logged + events.length,
		events: [...before.events, ...events],
		glades: woodsAfter(before, events),
		players: before.players.map((p, seat) => ({
			...p,
			score: events.reduce(
				(n, e) => (e.type === 'scored' && e.seat === seat ? n + e.points : n),
				p.score
			)
		}))
	};
	return { before, after };
}
