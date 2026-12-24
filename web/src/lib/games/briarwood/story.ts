/**
 * What just happened in the woods, as a story (`design/motion/story.ts`, docs/motion.md): from two
 * views, the steps the `Director` plays one at a time, in the order they happened. One step per
 * cause, with what follows from it inside:
 *
 * - **A move**: the warriors' figure walks from glade to glade, and the counts change as it arrives.
 * - **A battle** (`story-battle.ts`): who attacks whom, the dice and their hits, what each side loses,
 *   on a sheet beside the glade, then the points.
 * - **Pieces placed**: one step for a whole recruit or a Dawn's timber, each stamped where it lands.
 * - **Points**: a tag on the scorer's card in the step that earned them, saying what for (`why.ts`),
 *   with the total and a note per point.
 * - **A card played**: held up over the woods so everyone can read it.
 *
 * Your own small moves are asides over the live table; everything else is a scene the table waits
 * for. Pure; glades and points a step hasn't told yet are held back by key
 * (`held.ts`).
 */
import { countUp, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { Part, Step, Story } from '#lib/design/motion/story.js';
import type { Event, PublicView } from '#lib/engine/briarwood.js';
import type { Sheet } from './battle.js';
import { captionOf, lossText, type Removed, type Teller } from './captions.js';
import { pastOf, touched } from './held.js';
import { SMALL, alike, causal, freshEvents, seatOf } from './events.js';
import { eventCue } from './sounds.js';
import { Battles, silentBattle } from './story-battle.js';
import { bwPic, warriorPic } from './symbols.js';
import { forWhat, whyOf } from './why.js';

/** What the table draws itself while a step plays (`Director.boardPart`). */
export type Scene = Sheet | { kind: 'card'; face: number; seat: number; ms: number };

export const gladeAt = (g: number) => `[data-glade="${g}"]`;
export const forestAt = (f: number) => `[data-forest="${f}"]`;
const matAt = (seat: number) => `[data-mat-seat="${seat}"]`;
const scoreAt = (seat: number) => [`${matAt(seat)} .score`, matAt(seat)];
const DECK = ['[data-deck]', '[data-region="board"]'];
const DISCARD = ['[data-discard]', '[data-region="board"]'];

/** Ms at normal pace. */
const WALK = 950;
const REST = 650;
/** Long enough to read a tag that says what its points were for. */
const READ = 1000;
const CARD = 2400;
/** At most this many cards fly for one draw. */
const FLOCK = 3;

export function storyFor(was: PublicView | null, now: PublicView | null, t: Teller): Story | null {
	if (!was || !now || now.logged < was.logged) return null;
	if (now.logged === was.logged && !silentBattle(was, now)) return null;
	const events = causal(freshEvents(was, now));
	const own =
		was.turn?.seat === t.me &&
		now.turn?.seat === t.me &&
		was.phase.type === 'playing' &&
		!was.battle &&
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
	const past = pastOf(was, now, events);
	const steps: Step[] = [];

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
	/** Shows the glades as this event left them, `at` ms in. */
	const reveal = (x: Step, i: number, at: number) => {
		const keys = past.changes[i].map((c) => {
			x.hold![c.key] = c.before;
			return c.key;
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
	/** Points landing on a card: the tag says what for, and the total moves with it. */
	const land = (x: Step, is: number[], at: number) => {
		const all = is.map((i) => events[i] as Extract<Event, { type: 'scored' }>);
		const seat = all[0].seat;
		// a second gain in the same step adds to the first one's tag
		const own = landed.get(x)?.get(seat) ?? { sum: 0, whys: [] };
		own.sum += all.reduce((n, e) => n + e.points, 0);
		for (const i of is) {
			const { why } = whyOf(events, i, was, now);
			if (why && !own.whys.includes(why)) own.whys.push(why);
			const { key, before } = past.scores[i]!;
			x.hold![key] = before;
		}
		landed.set(x, new Map(landed.get(x)).set(seat, own));
		x.parts.push({ at, kind: 'reveal', keys: is.map((i) => past.scores[i]!.key) });
		x.parts.push({
			at,
			kind: 'tag',
			seat,
			anchor: scoreAt(seat),
			text: own.sum > 0 ? `+${own.sum}` : `−${-own.sum}`,
			why: own.whys.length ? own.whys.slice(0, 2).join(' + ') : undefined
		});
		const points = all.reduce((n, e) => n + Math.max(0, e.points), 0);
		if (points > 0)
			cue(
				x,
				at,
				countUp(points, { per: 1, tick: 'briarwood.point' }, voice(seat)).map((c) => c.cue)
			);
		x.ms = Math.max(x.ms, at + READ + Math.min(6, points) * 70);
		return own.whys;
	};
	const landed = new Map<Step, Map<number, { sum: number; whys: string[] }>>();
	const fall = (x: Step, at: number) =>
		cue(x, at, [{ id: 'briarwood.fall', ...voice(x.seat ?? t.me) }]);
	const battles = new Battles({
		was,
		now,
		events,
		past,
		t,
		step,
		reveal,
		score: land,
		sound: (x, at, e) => {
			const c = eventCue(e, t.me, seats);
			if (c) cue(x, at, [c]);
		},
		fall,
		gladeAt,
		matAt
	});
	battles.start();

	/** The event the last step began with: points it caused land in it. */
	let began = 0;
	for (let i = 0; i < events.length; i++) {
		const e = events[i];
		const seat = seatOf(e);
		const prev = steps.at(-1);
		const fought = battles.tell(i);
		if (fought) {
			i += fought - 1;
			continue;
		}

		// what a step before this one caused belongs to it
		if (e.type === 'scored') {
			const { at } = whyOf(events, i, was, now);
			if (prev && at !== null && at >= began) {
				if (prev.seat !== e.seat) prev.focus.push(matAt(e.seat));
				land(prev, [i], Math.max(300, prev.ms - REST));
			} else {
				const x = step('scored', e.seat, captionOf(e, now, t)!.title);
				x.sub = forWhat(land(x, [i], 300), e.seat === t.me);
				x.ms = Math.max(x.ms, 1400);
			}
			continue;
		}
		if (
			e.type === 'removed' &&
			prev &&
			(prev.id.includes('uprising') || prev.id.includes('crafted') || prev.id.includes('flipped'))
		) {
			const at = Math.max(300, prev.ms - REST);
			reveal(prev, i, at);
			const said = lossText(now, e as Removed, t);
			prev.sub = prev.id.includes('lost') ? `${prev.sub}. ${said}` : said;
			if (!prev.id.includes('lost')) {
				prev.id += '-lost';
				fall(prev, at);
			}
			continue;
		}
		if (i > 0 && alike(events[i - 1], e)) continue;
		let n = 1;
		while (i + n < events.length && alike(e, events[i + n])) n++;

		const said = captionOf(e, now, t, n);
		if (!said) continue;
		const x = step(e.type, seat, said.title, said.sub);
		began = i;
		for (let k = 0; k < n; k++) x.focus.push(...touched(events[i + k], now).map(gladeAt));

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
