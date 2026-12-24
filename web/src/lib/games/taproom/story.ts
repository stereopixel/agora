/**
 * What just happened at a Taproom table, as a story (`design/motion/story.ts`, docs/motion.md):
 * from two public views, the steps the `Director` plays one at a time.
 *
 * - **The guests arrive**: a draw is many small reveals; the table waits for the last one
 *   (`settling`) and tells it once: the others' tables fill, then yours, card by card.
 * - **The dice** tumble onto the coasters.
 * - **Serving**: each die, buy, guest and improvement is its own short step, from where it is to
 *   whoever gets it. Coins and beer climb a note for each one. Yours are asides over the live
 *   table; the others' are scenes, quicker.
 * - **Closing**: what was poured away, then the new evening and what the Moon brings.
 * - **The end**: every card that scores, counted a kind at a time (`closing.ts`).
 *
 * Pure. Anchors are `data-*` marks on the tavern shown, else on the player's own card.
 */
import { CLIMB, countUp, outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import { othersFirst, type Part, type Step, type Story } from '#lib/design/motion/story.js';
import {
	KINDS,
	KIND_NAME,
	TILES,
	TILE_NAME,
	type Die,
	type PlayerView,
	type PublicView,
	type Space
} from '#lib/engine/taproom.js';
import { closing, type CountScene } from './closing.js';
import { TURN_TRACK, bonusText, guestOf, monasteryBonus, seatedOf } from './data.js';
import { pointsOf } from './mat.js';
import { paint } from './paint.js';
import { spilt } from './plan.js';
import { poolText } from './words.js';

export interface Teller {
	me: number;
	/** "Ada"; "You" for you. */
	who: (seat: number) => string;
	/** The art set's root, for what flies. */
	root?: string;
}

/** What the tavern draws itself while a step plays (`boardPart`). */
export type Scene =
	{ kind: 'dice'; ms: number } | { kind: 'evening'; turn: number; ms: number } | CountScene;

// ---- anchors ------------------------------------------------------------------------------------

export const matAt = (seat: number) => `[data-mat-seat="${seat}"]`;
const inTavern = (seat: number, what: string) => `[data-tavern="${seat}"] ${what}`;
/** A table: in the tavern on the board, or the little one on its owner's card. */
const tableAt = (seat: number, i: number) => [
	inTavern(seat, `[data-table="${i}"]`),
	`${matAt(seat)} [data-seated="${i}"]`,
	matAt(seat)
];
export const tileAt = (seat: number, tile: string) => [
	inTavern(seat, `[data-tile="${tile}"]`),
	matAt(seat)
];
const deckAt = (seat: number) => [inTavern(seat, '[data-deck]'), matAt(seat)];
const spaceAt = (seat: number, s: Space) =>
	s.type === 'table' ? tableAt(seat, s.index) : tileAt(seat, s.type);
export const heldTable = (seat: number, i: number) => `table:${seat}:${i}`;

// ---- timing (ms at normal pace) -----------------------------------------------------------------

const FLIGHT = 900;
/** One small move: yours keeps its full flight, the others' are read from the bar. */
const MOVE = { you: 1050, others: 1150 };
const ARRIVE_GAP = 170;
const DICE_MS = 1200;
const EVENING_MS = 1700;
/** The most coins or mugs one payout sends into the air. */
const MOST = 5;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A draw is still being turned up: the table holds what it showed before. */
export const settling = (pub: PublicView | null) =>
	!!pub && pub.phase === 'draw' && pub.players.some((p) => p.draw === 'drawing');

export function storyFor(was: PublicView | null, now: PublicView, t: Teller): Story | null {
	if (!was || now.turn < was.turn || settling(now)) return null;
	const steps = new Telling(was, now, t).steps();
	if (!steps.length) return null;
	const own =
		was.phase === 'serve' && now.phase === 'serve' && was.serving === t.me && now.serving === t.me;
	return {
		steps,
		summary: steps.map((s) => `${s.title}${/[.!]$/.test(s.title) ? '' : '.'}`).join(' '),
		aside: own,
		own
	};
}

class Telling {
	constructor(
		private was: PublicView,
		private now: PublicView,
		private t: Teller
	) {}

	steps(): Step[] {
		const { was, now } = this;
		if (!was.outcome && now.outcome)
			return [...this.serving(), ...this.closing(), ...closing(now, this.t)];
		return [
			...this.serving(),
			...(now.serving !== was.serving || now.turn > was.turn ? this.closing() : []),
			...(now.turn > was.turn ? this.evening() : []),
			...this.arrivals(),
			...this.dice(),
			...(now.serving !== null && now.serving !== was.serving ? this.opens(now.serving) : [])
		];
	}

	private voice(seat: number) {
		return voiceOf(seat, this.t.me, this.now.players.length);
	}
	private cue(seat: number, id: string, at = 0, rate?: number): Part {
		const cue: Cue = { id, ...this.voice(seat), ...(rate ? { rate } : {}) };
		return { kind: 'cue', at, cues: [cue] };
	}
	/** "Ada takes", "You take". */
	private says(seat: number, verb: string, rest: string) {
		const you = seat === this.t.me;
		return `${this.t.who(seat)} ${you ? verb : `${verb}${/(s|sh|ch)$/.test(verb) ? 'es' : 's'}`} ${rest}`;
	}
	private step(
		seat: number,
		id: string,
		title: string,
		parts: Part[],
		o: { sub?: string; focus?: string[]; ms?: number } = {}
	): Step {
		return {
			id: `${this.now.turn}-${seat}-${id}`,
			seat,
			title,
			sub: o.sub,
			focus: o.focus ?? [],
			parts,
			ms: o.ms ?? (seat === this.t.me ? MOVE.you : MOVE.others)
		};
	}

	// ---- one player serving ------------------------------------------------------------------

	private serving(): Step[] {
		const { was, now } = this;
		const s = was.serving;
		if (was.phase !== 'serve' || s === null || now.turn > was.turn) return [];
		const a = was.players[s];
		const b = now.players[s];
		const out: Step[] = [];
		const gone = now.serving === s ? a.dice.filter((d) => !b.dice.some((x) => x.id === d.id)) : [];
		for (const d of gone) if (d.at) out.push(this.pays(s, d, d.at, a, b));
		if (!gone.length && b.counterGuests < a.counterGuests) out.push(this.walk(s, a, b, 'counter'));
		KINDS.forEach((k, i) => {
			if (b.bought[i] && !a.bought[i]) out.push(this.wins(s, k));
		});
		b.upgraded.forEach((up, i) => {
			if (up && !a.upgraded[i]) out.push(this.improves(s, i));
		});
		if (b.recruited && !a.recruited) out.push(this.recruits(s, a, b));
		const nobles = (b.worth.nobles - a.worth.nobles) / 10;
		const improved = b.upgraded.filter((u, i) => u && !a.upgraded[i]).length;
		if (nobles - improved > 0 && b.monastery === a.monastery)
			out.push(this.winsNobles(s, nobles - improved));
		if (b.denied < a.denied) {
			const i = a.tables.findIndex((x, k) => x && !b.tables[k]);
			if (i >= 0) out.push(this.sendsAway(s, i));
		}
		return out;
	}

	/** A die collected: coins or beer fly from it, a note higher for each. */
	private pays(s: number, d: Die, at: Space, a: PlayerView, b: PlayerView): Step {
		const from = spaceAt(s, at);
		if (at.type === 'monk') return this.walk(s, a, b, `die-${d.id}`);
		const beer = at.type === 'brewer' || at.type === 'barrel';
		const n = Math.max(0, beer ? b.beer - a.beer : b.thalers - a.thalers);
		const what = beer ? `${n} Beer` : plural(n, 'Thaler');
		const source = at.type === 'table' ? this.guestName(a, at.index) : `The ${TILE_NAME[at.type]}`;
		const why = at.type === 'table' ? source.replace('The ', '') : TILE_NAME[at.type];
		const verb = beer ? (at.type === 'brewer' ? 'brews' : 'pours') : 'pays';
		return this.step(
			s,
			`die-${d.id}`,
			s === this.t.me ? `${source} ${verb} ${what}` : `${this.t.who(s)}: ${what}`,
			[{ kind: 'ring', at: 0, anchors: [from[0]], seat: s }, ...this.flow(s, from, n, beer, why)],
			{ focus: [from[0]] }
		);
	}

	private flow(s: number, from: string[], n: number, beer: boolean, why: string, at = 80): Part[] {
		if (n <= 0) return [];
		const img = paint.chip(beer ? 'beer' : 'thaler', this.t.root);
		const pool = `${matAt(s)} [data-stat="${beer ? 'beer' : 'thaler'}"]`;
		const to = [pool, matAt(s)];
		// your card names its figures: the "+2" goes over the name, so the count stays readable
		const tag = [`${pool} .chip-label`, ...to];
		const count = countUp(
			n,
			{ tick: beer ? 'taproom.beer' : 'taproom.coin', per: 1 },
			this.voice(s)
		);
		return [
			...[...Array(Math.min(n, MOST)).keys()].map((i): Part => ({
				kind: 'fly',
				at: at + i * 70,
				from,
				to,
				seat: s,
				img,
				bare: true
			})),
			{ kind: 'cue', at: at + FLIGHT - 260, cues: count.map((c) => c.cue) },
			{ kind: 'tag', at: at + FLIGHT - 200, seat: s, anchor: tag, text: `+${n}`, why }
		];
	}

	/** Along the Monastery: the spaces passed ring, then what they gave. */
	private walk(s: number, a: PlayerView, b: PlayerView, id: string): Step {
		const passed: number[] = [];
		for (let x = a.monastery; x !== b.monastery;) passed.push((x = (x + 1) % 23));
		const spaces = passed.map((x) => `[data-space="${x}"]`);
		const won = passed.map(monasteryBonus).filter((x) => x.type !== 'none');
		const thalers = b.thalers - a.thalers;
		return this.step(
			s,
			`walk-${id}`,
			this.says(s, 'move', `to ${b.monastery} at the Monastery`),
			[
				...passed.map((_, i) => this.cue(s, 'taproom.step', i * 220, 2 ** (CLIMB[i] / 12))),
				{ kind: 'ring', at: 120, anchors: spaces, seat: s },
				...(won.length ? [this.cue(s, 'taproom.bell', passed.length * 220 + 120)] : []),
				...this.flow(s, [spaces.at(-1)!, matAt(s)], thalers, false, 'Monastery', 420)
			],
			{
				sub: won.length ? `It gives: ${won.map(bonusText).join(', ')}.` : undefined,
				focus: spaces,
				ms: (won.length ? 2000 : 900) + passed.length * 200
			}
		);
	}

	/** A card from the shop onto the player's deck. */
	private card(s: number, from: string[], img: string): Part[] {
		return [
			{
				kind: 'fly',
				at: 60,
				from: [...from, '[data-region="me"]'],
				to: deckAt(s),
				seat: s,
				img,
				card: true
			},
			this.cue(s, 'taproom.card', 60)
		];
	}
	private points(s: number, why: string): Part[] {
		const n = pointsOf(this.now.players[s].worth) - pointsOf(this.was.players[s].worth);
		if (!n) return [];
		return [
			{
				kind: 'tag',
				at: FLIGHT,
				seat: s,
				// on your card it goes over the words under the points, so the points stay readable
				anchor: [
					...(s === this.t.me ? [`${matAt(s)} .score small`] : []),
					`${matAt(s)} .score`,
					matAt(s)
				],
				text: `${n > 0 ? '+' : '−'}${Math.abs(n)}`,
				why
			}
		];
	}
	private wins(s: number, k: (typeof KINDS)[number]): Step {
		return this.step(s, `buy-${k}`, this.says(s, 'buy', `a ${KIND_NAME[k]}`), [
			...this.card(s, [`[data-shop="staff:${k}"]`], paint.card({ kind: k }, this.t.root)),
			...this.points(s, KIND_NAME[k])
		]);
	}
	private recruits(s: number, a: PlayerView, b: PlayerView): Step {
		const left = this.was.display.find((g) => !this.now.display.some((x) => x.card === g.card));
		const got = left ?? this.was.pile3Top;
		const g = guestOf(got?.face ?? null);
		const img = g
			? paint.card({ type: 'guest', cost: g.cost, bonus: g.bonus }, this.t.root)
			: paint.cardBack(this.t.root);
		const sub = g && g.bonus.type !== 'none' ? `Right away: ${bonusText(g.bonus)}.` : undefined;
		const parts = [
			...this.card(s, [`[data-shop="guest:${got?.card}"]`], img),
			...this.points(s, 'guest')
		];
		if (g?.bonus.type === 'thalers')
			parts.push(...this.flow(s, [matAt(s)], g.bonus.n, false, 'guest', 300));
		if (g?.bonus.type === 'monk' && b.monastery !== a.monastery)
			parts.push(this.cue(s, 'taproom.step', 700), {
				kind: 'ring',
				at: 700,
				anchors: [`[data-space="${b.monastery}"]`],
				seat: s
			});
		return this.step(s, 'recruit', this.says(s, 'win', 'over a guest'), parts, {
			sub,
			ms: sub ? 1700 : 1200
		});
	}
	private winsNobles(s: number, n: number): Step {
		return this.step(
			s,
			'nobles',
			this.says(s, 'win', n === 1 ? 'over a Noble' : `over ${n} Nobles`),
			[
				...[...Array(n).keys()].map((i): Part => ({
					kind: 'fly',
					at: 60 + i * 140,
					from: ['[data-shop^="noble:"]', '[data-region="me"]'],
					to: deckAt(s),
					seat: s,
					img: paint.card({ type: 'noble' }, this.t.root),
					card: true
				})),
				this.cue(s, 'taproom.noble', 300),
				...this.points(s, n === 1 ? 'Noble' : 'Nobles')
			],
			{ ms: 1500 }
		);
	}
	private improves(s: number, i: number): Step {
		const tile = TILES[i];
		const at = tileAt(s, tile);
		return this.step(
			s,
			`improve-${tile}`,
			this.says(s, 'improve', `the ${TILE_NAME[tile]}`),
			[
				{ kind: 'stamp', at: 0, anchor: at[0], seat: s },
				this.cue(s, 'taproom.build'),
				...this.points(s, 'Noble')
			],
			{ focus: [at[0]], ms: 1300 }
		);
	}
	private sendsAway(s: number, i: number): Step {
		return this.step(
			s,
			`away-${i}`,
			this.says(s, 'send', 'a guest away'),
			[
				{ kind: 'ring', at: 0, anchors: [tableAt(s, i)[0]], seat: s },
				this.cue(s, 'taproom.door'),
				...this.points(s, 'guest gone')
			],
			{ sub: 'The card leaves the deck for good.' }
		);
	}

	// ---- between players and evenings ----------------------------------------------------------

	private closing(): Step[] {
		const s = this.was.serving;
		if (this.was.phase !== 'serve' || s === null) return [];
		const lost = spilt(this.was.players[s]);
		if (!lost) return [];
		return [
			this.step(
				s,
				'closes',
				this.says(s, 'lose', poolText(lost.thalers, lost.beer)),
				[this.cue(s, 'taproom.spill')],
				{ sub: 'More than fits in the Safe or the Storage.', ms: 1000 }
			)
		];
	}

	private evening(): Step[] {
		const { turn, start } = this.now;
		return [
			{
				id: `evening-${turn}`,
				seat: null,
				title: `Evening ${turn}`,
				sub: `${TURN_TRACK[turn - 1]?.text}. ${this.says(start, 'serve', 'first')}.`,
				focus: [],
				parts: [
					{ kind: 'board', at: 0, ms: EVENING_MS, data: { kind: 'evening', turn, ms: EVENING_MS } },
					{ kind: 'cue', at: 0, cues: [{ id: 'taproom.evening' }] }
				],
				ms: EVENING_MS
			}
		];
	}

	/** Everyone's guests sit down: the others at once, then yours one by one. */
	private arrivals(): Step[] {
		const { was, now, t } = this;
		const fresh = (s: number) => {
			const redrew =
				was.phase === 'draw' && now.players[s].counterGuests < was.players[s].counterGuests;
			// the same evening, before the dice: whoever already sits there was told about
			const seen =
				was.turn === now.turn && (was.phase === 'draw' || was.phase === 'roll') && !redrew;
			const before = seen ? was.players[s].tables : [];
			return now.players[s].tables.flatMap((x, i) => (x && !before[i] ? [i] : []));
		};
		if (now.phase !== 'draw' && !(was.phase !== 'draft' && now.phase === 'draft')) return [];
		const seats = othersFirst(now.players.length, t.me).filter((s) => fresh(s).length);
		return seats.map((s) => {
			const you = s === t.me;
			const at = fresh(s);
			const p = now.players[s];
			const staff = KINDS.flatMap((k, i) => (p.drawn[i] ? [`${p.drawn[i]} ${KIND_NAME[k]}`] : []));
			const gap = you ? ARRIVE_GAP : 60;
			const parts = at.flatMap((i, k): Part[] => {
				const x = p.tables[i]!;
				return [
					{
						kind: 'fly',
						at: k * gap,
						from: deckAt(s),
						to: tableAt(s, i),
						seat: s,
						img: seatedImg(x.face, t.root),
						card: true
					},
					...(you
						? [this.cue(s, 'taproom.guest', k * gap + FLIGHT - 220, 2 ** (CLIMB[k] / 12))]
						: []),
					...(you
						? [{ kind: 'reveal', at: k * gap + FLIGHT, keys: [heldTable(s, i)] } as Part]
						: [])
				];
			});
			if (!you) parts.push(this.cue(s, 'taproom.guest', FLIGHT - 220));
			return {
				...this.step(
					s,
					'arrive',
					you ? 'Your guests arrive' : `${t.who(s)}: ${plural(at.length, 'guest')}`,
					parts,
					{
						sub: staff.length ? `And from the staff: ${staff.join(', ')}.` : undefined,
						ms: (at.length - 1) * gap + FLIGHT + (you ? 650 : 250)
					}
				),
				...(you ? { hold: Object.fromEntries(at.map((i) => [heldTable(s, i), null])) } : {})
			};
		});
	}

	private dice(): Step[] {
		const { was, now } = this;
		if (now.phase !== 'draft' || (was.phase === 'draft' && was.turn === now.turn)) return [];
		return [
			{
				id: `dice-${now.turn}`,
				seat: null,
				title: 'The dice are rolled',
				focus: [],
				parts: [
					{ kind: 'board', at: 0, ms: DICE_MS, data: { kind: 'dice', ms: DICE_MS } },
					{ kind: 'cue', at: 0, cues: [{ id: 'dice.roll' }] }
				],
				ms: DICE_MS
			}
		];
	}

	private opens(s: number): Step[] {
		const beer = this.now.players[s].drawn[0];
		const you = s === this.t.me;
		return [
			this.step(
				s,
				'opens',
				you ? 'You serve now' : `${this.t.who(s)} serves now`,
				[
					this.cue(s, 'taproom.door'),
					...this.flow(s, tileAt(s, 'storage'), beer, true, 'Barbacks', 120)
				],
				{ sub: beer ? `Barbacks bring ${beer} Beer.` : undefined, ms: beer ? 1300 : 800 }
			)
		];
	}

	private guestName(p: PlayerView, i: number) {
		const x = p.tables[i];
		const type = x && seatedOf(x.face)?.type;
		return type === 'noble' ? 'The Noble' : type === 'regular' ? 'The regular' : 'The guest';
	}
}

export function seatedImg(face: number, root?: string) {
	const s = seatedOf(face);
	return s
		? paint.card(
				{
					type: s.type,
					die: s.die,
					...(s.type === 'guest' ? { cost: s.cost, bonus: s.bonus } : {})
				},
				root
			)
		: paint.cardBack(root);
}

export const endCue = (won: boolean): Cue => outcomeCue(won);
