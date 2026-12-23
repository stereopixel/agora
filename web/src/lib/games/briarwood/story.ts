/**
 * What just happened in the woods, as a story (`design/motion/story.ts`, docs/motion.md): from two
 * views, the steps the `Director` plays one at a time, in the order they happened. One step per
 * cause, with what follows from it inside:
 *
 * - **A move**: the warriors' figure walks from glade to glade, and the counts change as it arrives.
 * - **A battle**: who attacks whom, then the dice over the glade, then the losses there.
 * - **Pieces placed**: one step for a whole recruit or a Dawn's timber, each stamped where it lands.
 * - **Points**: a tag on the scorer's card in the step that earned them, a note per point.
 * - **A card played**: held up over the woods so everyone can read it.
 *
 * Your own small moves are asides over the live table; everything else is a scene the table waits
 * for. Pure; glades a step hasn't told yet are held back by key (`gladeKey`).
 */
import { countUp, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { Part, Step, Story } from '#lib/design/motion/story.js';
import type { Event, GladeView, PublicView } from '#lib/engine/briarwood.js';
import { captionOf, count, lossText, obj, type Removed, type Teller } from './captions.js';
import { eventCue } from './sounds.js';
import { bwPic, warriorPic } from './symbols.js';

/** What the table draws itself while a step plays (`Director.boardPart`). */
export type Scene =
	| { kind: 'dice'; glade: number; hits: [number, number]; seats: [number, number]; ms: number }
	| { kind: 'card'; face: number; seat: number; ms: number };

export const gladeKey = (g: number) => `glade:${g}`;
export const gladeAt = (g: number) => `[data-glade="${g}"]`;
export const forestAt = (f: number) => `[data-forest="${f}"]`;
const matAt = (seat: number) => `[data-mat-seat="${seat}"]`;
const scoreAt = (seat: number) => [`${matAt(seat)} .score`, matAt(seat)];
const DECK = ['[data-deck]', '[data-region="board"]'];
const DISCARD = ['[data-discard]', '[data-region="board"]'];

/** Ms at normal pace. */
const WALK = 950;
const REST = 650;
const DICE = 2600;
const CARD = 2400;
/** At most this many cards fly for one draw. */
const FLOCK = 3;

/** The events between two views; the view keeps only the latest, so a long gap tells those. */
export const freshEvents = (was: PublicView, now: PublicView): Event[] =>
	now.events.slice(Math.max(0, now.events.length - Math.max(0, now.logged - was.logged)));

const seatOf = (e: Event): number | null =>
	'seat' in e ? e.seat : e.type === 'battle' ? e.attacker : e.type === 'robbed' ? e.thief : null;

/** The glades an event changes. */
function touched(e: Event): number[] {
	switch (e.type) {
		case 'moved':
			return [e.from, e.to];
		case 'placed':
		case 'removed':
		case 'uprising':
		case 'explored':
		case 'scorched':
		case 'flipped':
		case 'exposed':
			return [e.glade];
		default:
			return [];
	}
}

/** Events that need no step of their own: their cause's step says them. */
const alike = (a: Event, b: Event) =>
	(a.type === 'placed' &&
		b.type === 'placed' &&
		a.seat === b.seat &&
		a.building === b.building &&
		a.token === b.token) ||
	(a.type === 'supporter' && b.type === 'supporter' && a.seat === b.seat);

/** Moves you make that only need a flash where they land: they never take your buttons away. */
const SMALL = new Set<Event['type']>([
	'moved',
	'placed',
	'crafted',
	'scored',
	'drew',
	'supporter',
	'captain',
	'wandered',
	'aided',
	'edict',
	'revealed',
	'bought',
	'swayed',
	'took',
	'explored',
	'quest',
	'regard',
	'priced',
	'turn'
]);

export function storyFor(was: PublicView | null, now: PublicView | null, t: Teller): Story | null {
	if (!was || !now || now.logged <= was.logged) return null;
	const events = freshEvents(was, now);
	const own =
		was.turn?.seat === t.me &&
		now.turn?.seat === t.me &&
		was.phase.type === 'playing' &&
		events.every((e) => SMALL.has(e.type) && (seatOf(e) ?? t.me) === t.me);
	const steps = tell(was, now, events, t, own);
	if (!steps.length) return null;
	return {
		steps,
		summary: steps
			.slice(0, 3)
			.map((s) => s.title)
			.join('. '),
		aside: own,
		own
	};
}

function tell(was: PublicView, now: PublicView, events: Event[], t: Teller, own: boolean): Step[] {
	const seats = now.players.length;
	const voice = (s: number) => voiceOf(s, t.me, seats);
	/** The last event to touch each glade: its new state shows there. */
	const last = new Map<number, number>();
	events.forEach((e, i) => touched(e).forEach((g) => last.set(g, i)));
	const steps: Step[] = [];
	// a roll belongs to the battle declared before it, perhaps in an earlier update
	let battle = now.battle ?? was.battle ?? null;
	for (let k = now.events.length - 1; k >= 0 && !battle; k--) {
		const e = now.events[k];
		if (e.type === 'battle') battle = e as unknown as typeof battle;
	}

	const step = (id: string, seat: number | null, title: string, sub?: string): Step => {
		const x: Step = {
			id: `${now.logged}-${steps.length}-${id}`,
			seat,
			title,
			sub,
			focus: [],
			hold: {},
			parts: [],
			ms: 0
		};
		steps.push(x);
		return x;
	};
	/** Shows the glades whose last change this event is, `at` ms in. */
	const reveal = (x: Step, i: number, at: number) => {
		const keys = touched(events[i])
			.filter((g) => last.get(g) === i && was.glades[g])
			.map((g) => {
				x.hold![gladeKey(g)] = was.glades[g];
				return gladeKey(g);
			});
		if (keys.length) x.parts.push({ at, kind: 'reveal', keys });
	};
	const cue = (x: Step, at: number, cues: Cue[]) =>
		cues.length && x.parts.push({ at, kind: 'cue', cues });
	const fly = (
		x: Step,
		at: number,
		from: string[],
		to: string[],
		seat: number,
		look: Partial<Part>
	) => x.parts.push({ at, kind: 'fly', from, to, seat, ...look } as Part);
	const cardBack = { img: bwPic('card'), card: true };
	/** Points, on the step that earned them. */
	const score = (x: Step, seat: number, points: number) => {
		const at = Math.max(300, x.ms - REST);
		x.parts.push({
			at,
			kind: 'tag',
			seat,
			anchor: scoreAt(seat),
			text: points > 0 ? `+${points}` : `−${-points}`
		});
		if (points > 0)
			cue(
				x,
				at,
				countUp(points, { per: 1, tick: 'briarwood.point' }, voice(seat)).map((c) => c.cue)
			);
		x.ms = Math.max(x.ms, at + REST + Math.min(6, Math.abs(points)) * 70);
	};

	for (let i = 0; i < events.length; i++) {
		const e = events[i];
		const seat = seatOf(e);
		const prev = steps.at(-1);
		if (e.type === 'battle') battle = e as unknown as typeof battle;

		// what a step before this one caused belongs to it
		if (e.type === 'scored') {
			if (prev && (prev.seat === e.seat || prev.id.includes('rolled')))
				score(prev, e.seat, e.points);
			else {
				const x = step('scored', e.seat, captionOf(e, now, t)!.title);
				x.ms = REST + 300;
				score(x, e.seat, e.points);
			}
			continue;
		}
		if (
			e.type === 'removed' &&
			prev &&
			(prev.id.includes('rolled') ||
				prev.id.includes('uprising') ||
				prev.id.includes('ambushed') ||
				prev.id.includes('crafted') ||
				prev.id.includes('flipped'))
		) {
			const at = prev.id.includes('rolled') ? 1500 : Math.max(300, prev.ms - REST);
			reveal(prev, i, at);
			const said = lossText(now, e as Removed, t);
			prev.sub =
				prev.id.includes('lost') || prev.id.includes('rolled') ? `${prev.sub}. ${said}` : said;
			if (!prev.id.includes('lost')) {
				prev.id += '-lost';
				cue(prev, at, [{ id: 'briarwood.fall', ...voice(prev.seat ?? t.me) }]);
			}
			continue;
		}
		if (i > 0 && alike(events[i - 1], e)) continue;
		let n = 1;
		while (i + n < events.length && alike(e, events[i + n])) n++;

		const said =
			e.type === 'rolled'
				? {
						title: `${count(e.attacker, 'hit')} for ${battle ? obj(t, battle.attacker) : 'the attacker'}, ${e.defender} back`,
						sub: `Rolled ${e.dice[0]} and ${e.dice[1]}`
					}
				: captionOf(e, now, t, n);
		if (!said) continue;
		const x = step(
			e.type,
			e.type === 'rolled' ? (battle?.attacker ?? null) : seat,
			said.title,
			said.sub
		);
		for (let k = 0; k < n; k++) x.focus.push(...touched(events[i + k]).map(gladeAt));

		switch (e.type) {
			case 'moved': {
				reveal(x, i, WALK);
				x.ms = WALK + REST;
				break;
			}
			case 'wandered': {
				const f = now.players[e.seat]?.faction;
				const from = f === 'vagabond2' ? was.vagabond2?.place : was.vagabond?.place;
				const to = 'glade' in e.to ? gladeAt(e.to.glade) : forestAt(e.to.forest);
				x.focus.push(to);
				if (from && f)
					fly(
						x,
						120,
						['glade' in from ? gladeAt(from.glade) : forestAt(from.forest)],
						[to],
						e.seat,
						{ img: warriorPic(f, e.seat), bare: true }
					);
				x.ms = WALK + REST;
				break;
			}
			case 'placed':
				for (let k = 0; k < n; k++) {
					const p = events[i + k] as typeof e;
					const at = 150 + k * 170;
					reveal(x, i + k, at);
					x.parts.push({ at, kind: 'stamp', anchor: gladeAt(p.glade), seat: e.seat });
				}
				x.ms = 150 + n * 170 + REST + 250;
				break;
			case 'supporter':
				for (let k = 0; k < Math.min(n, FLOCK); k++)
					fly(x, 80 + k * 170, DECK, [matAt(e.seat)], e.seat, cardBack);
				x.ms = WALK + Math.min(n, FLOCK) * 170 + 200;
				break;
			case 'rolled': {
				const g = battle?.glade ?? 0;
				x.focus.push(gladeAt(g));
				x.parts.push({
					at: 0,
					kind: 'board',
					ms: DICE,
					data: {
						kind: 'dice',
						glade: g,
						hits: [e.attacker, e.defender],
						seats: [battle?.attacker ?? 0, battle?.defender ?? 0],
						ms: DICE
					} satisfies Scene
				});
				x.ms = DICE + 200;
				break;
			}
			case 'crafted':
			case 'dominance': {
				const others = e.seat !== t.me;
				if (others)
					x.parts.push({
						at: 0,
						kind: 'board',
						ms: CARD,
						data: { kind: 'card', face: e.face, seat: e.seat, ms: CARD } satisfies Scene
					});
				x.ms = others ? CARD : REST;
				break;
			}
			case 'drew':
			case 'took':
				for (let k = 0; k < Math.min(e.type === 'drew' ? e.count : 1, FLOCK); k++)
					fly(
						x,
						80 + k * 170,
						e.type === 'took' ? DISCARD : DECK,
						[matAt(e.seat)],
						e.seat,
						cardBack
					);
				x.ms = WALK + 350;
				break;
			case 'robbed':
				fly(x, 80, [matAt(e.victim)], [matAt(e.thief)], e.thief, cardBack);
				x.focus.push(matAt(e.victim));
				x.ms = WALK + REST;
				break;
			case 'aided':
				fly(x, 80, [matAt(e.seat)], [matAt(e.target)], e.seat, cardBack);
				x.focus.push(matAt(e.target));
				x.ms = WALK + REST;
				break;
			case 'discarded':
				fly(x, 80, [matAt(e.seat)], DISCARD, e.seat, cardBack);
				x.ms = WALK + 350;
				break;
			case 'uprising':
				x.parts.push({ at: 100, kind: 'ring', anchors: [gladeAt(e.glade)], seat: e.seat });
				reveal(x, i, 500);
				x.ms = 1500 + REST;
				break;
			case 'battle':
				x.parts.push({ at: 60, kind: 'ring', anchors: [gladeAt(e.glade)], seat: e.attacker });
				x.focus.push(gladeAt(e.glade), matAt(e.defender));
				x.ms = 1500;
				break;
			default:
				reveal(x, i, 300);
				x.ms = 1100 + (x.sub ? 700 : 0);
		}
		const sound = eventCue(e, t.me, seats);
		if (sound) cue(x, e.type === 'moved' || e.type === 'wandered' ? 120 : 60, [sound]);
	}
	// your own small moves: the board and its sound are enough, so they pass quickly
	if (own) for (const x of steps) x.ms = Math.min(x.ms, 1100);
	return steps;
}

/** The glades as the story has told them: a held one shows its old pieces until its step. */
export const heldGlades = (glades: GladeView[], held: ReadonlyMap<string, unknown>): GladeView[] =>
	held.size ? glades.map((g, i) => (held.get(gladeKey(i)) as GladeView | undefined) ?? g) : glades;
