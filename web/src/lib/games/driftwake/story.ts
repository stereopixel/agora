/**
 * What just happened at a Driftwake table, as a story (`design/motion/story.ts`, docs/motion.md):
 * from the new events, the steps the `Director` plays one at a time.
 *
 * - **The hazard dice** are thrown by everyone who carries some, all at once, then settle in the
 *   lanes.
 * - **A card played** flies to its player's lane and what it was played for fills.
 * - **The contract ends** with its result over the board, then each player is paid in turn, others
 *   first and you last, with a receipt by their card. The contract stays up until all are paid.
 * - **Buying**: the part or card flies from the Armory to the ship it joins.
 * - **An objective claimed** gets the table to itself: it is what wins games.
 *
 * Your own small moves are asides over the live table. Pure.
 */
import { countUp, outcomeCue, voiceOf, type Cue } from '#lib/audio/cue.js';
import type { ReceiptItem, Part, Step, Story } from '#lib/design/motion/story.js';
import { othersFirst } from '#lib/design/motion/story.js';
import type { Event, PublicView } from '#lib/engine/driftwake.js';
import {
	KIND_TEXT,
	REQS,
	RULES,
	contract,
	crewOf,
	faceName,
	kindOf,
	rewards,
	shipPartDef
} from './data.js';
import { paint } from './paint.js';
import { KEY, type HeldMission, type HeldSeat, type HeldShop } from './told.js';

export interface Teller {
	me: number;
	/** "Ada"; "You" for you. */
	who: (seat: number) => string;
	/** The art set's root, for what flies. */
	root?: string;
}

/** What the board draws itself while a step plays (`boardPart`). */
export type Scene =
	| { kind: 'roll'; rolls: { seat: number; dice: number[] }[]; ms: number }
	| { kind: 'result'; contract: number; success: boolean }
	| { kind: 'claim'; seat: number; objective: number };

const matAt = (seat: number) => `[data-mat-seat="${seat}"]`;
const laneAt = (seat: number) => [`[data-lane="${seat}"] .played`, matAt(seat)];
const statAt = (seat: number, id: string) => [`${matAt(seat)} [data-stat="${id}"]`, matAt(seat)];
const MISSION = '[data-mission]';
/** Lit whole while the board shows something of its own: dimmed, the dice would be hard to read. */
const BOARD = '[data-region="board"]';

/** ms at normal pace. */
const FLIGHT = 900;
export const LANDS = 1500;
const ROLL_MS = 3000;
const PLAY = { you: 1050, others: 1700 };
const PAID = 2000;

export const hazardOf = (dice: number[]) => dice.reduce((a, b) => a + b, 0);

/** The events of `now` not yet in `was`. */
export function freshEvents(was: PublicView, now: PublicView): Event[] {
	const n = now.seq - was.seq;
	return n > 0 ? now.events.slice(Math.max(0, now.events.length - n)) : [];
}

const TALK = new Set<Event['type']>(['proposed', 'accepted', 'declined']);
const OWN = new Set<Event['type']>([
	'played',
	'used',
	'hired',
	'drew',
	'bought',
	'installed',
	'swappedContract',
	'trashed'
]);

export function storyFor(was: PublicView | null, now: PublicView, t: Teller): Story | null {
	if (!was || now.seq < was.seq) return null;
	const fresh = freshEvents(was, now);
	const steps = new Telling(was, now, fresh, t).steps();
	if (!steps.length) return null;
	const own =
		was.phase === now.phase &&
		fresh.every((e) => OWN.has(e.type) && 'seat' in e && e.seat === t.me);
	return {
		steps,
		summary: steps.map((s) => `${s.title}.${s.sub ? ` ${s.sub}` : ''}`).join(' '),
		aside: own || fresh.every((e) => TALK.has(e.type)),
		own
	};
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

class Telling {
	#out: Step[] = [];
	#n = 0;
	/** How many of each player's cards on the table are already told. */
	#told: number[];
	/** Parts whose purchase is told: their install is the same step. */
	#bought = new Set<number>();

	constructor(
		private was: PublicView,
		private now: PublicView,
		private fresh: Event[],
		private t: Teller
	) {
		// a new contract clears the table: its plays are counted from none
		this.#told = now.players.map((_, s) =>
			fresh.some((e) => e.type === 'launched') ? 0 : was.players[s].play.length
		);
	}

	private voice = (seat: number) => voiceOf(seat, this.t.me, this.now.seats);
	private cue = (id: string, seat: number | null = null, at = 0, rate?: number): Part => ({
		kind: 'cue',
		at,
		cues: [{ id, ...(seat === null ? {} : this.voice(seat)), ...(rate ? { rate } : {}) } as Cue]
	});
	/** "Ada plays", "You play". */
	private says(seat: number, verb: string, rest: string) {
		const s = seat === this.t.me ? verb : /(s|sh|ch|x)$/.test(verb) ? `${verb}es` : `${verb}s`;
		return `${this.t.who(seat)} ${s} ${rest}`;
	}
	private add(
		seat: number | null,
		title: string,
		parts: Part[],
		o: Partial<Pick<Step, 'sub' | 'focus' | 'hold' | 'ms'>> = {}
	) {
		this.#out.push({
			id: `${this.now.seq}-${this.#n++}`,
			seat,
			title,
			sub: o.sub,
			focus: o.focus ?? [],
			hold: o.hold,
			parts,
			ms: o.ms ?? 1300
		});
	}

	steps(): Step[] {
		const rolls = this.fresh.flatMap((e) => (e.type === 'rolled' && e.dice.length ? [e] : []));
		let rolled = false;
		for (const [i, e] of this.fresh.entries()) {
			switch (e.type) {
				case 'firstMissionLeader':
					this.add(e.seat, this.says(e.seat, 'roll', 'the least hazard'), [], {
						sub: `${e.seat === this.t.me ? 'You are' : `${this.t.who(e.seat)} is`} the first Mission Leader.`,
						ms: 1800
					});
					break;
				case 'turn':
					// the opening roll has just said so
					if (this.fresh.some((x) => x.type === 'firstMissionLeader')) break;
					this.add(
						e.seat,
						e.seat === this.t.me
							? 'You are Mission Leader'
							: `${this.t.who(e.seat)} is Mission Leader`,
						[
							{ kind: 'ring', at: 0, anchors: [matAt(e.seat)], seat: e.seat },
							this.cue('driftwake.switch', e.seat)
						],
						{ ms: 1200 }
					);
					break;
				case 'swappedContract':
					this.swapped(e.seat, e.contract, e.paid);
					break;
				case 'stayedAtBase':
					this.stays(e.seat);
					break;
				case 'negotiating':
					this.add(
						e.seat,
						this.says(e.seat, 'share', `out ${contract(e.contract).name}`),
						[this.cue('driftwake.switch', e.seat)],
						{ sub: `It pays ${rewards(contract(e.contract))}.`, focus: [MISSION] }
					);
					break;
				case 'proposed':
					this.add(
						e.seat,
						this.says(e.seat, 'propose', 'terms'),
						[this.cue('driftwake.offer', e.seat)],
						{
							focus: [`[data-offer="${e.id}"]`],
							ms: 1000
						}
					);
					break;
				case 'accepted':
				case 'declined': {
					const yes = e.type === 'accepted';
					this.add(
						e.seat,
						this.says(e.seat, yes ? 'agree' : 'decline', yes ? 'to the terms' : 'the terms'),
						[this.cue(yes ? 'driftwake.agree' : 'driftwake.no', e.seat)],
						{ focus: [`[data-offer="${e.id}"]`], ms: 1000 }
					);
					break;
				}
				case 'gaveUp':
					this.add(e.seat, this.says(e.seat, 'give', `up on ${contract(e.contract).name}`), [
						this.cue('driftwake.no', e.seat)
					]);
					break;
				case 'launched': {
					const name = contract(e.contract).name;
					const alone = e.shares.length === 1;
					const lead = this.now.missionLeader;
					this.add(
						alone ? lead : null,
						alone ? this.says(lead, 'take', `${name} alone`) : `${name} is launched`,
						[this.cue('driftwake.launch')],
						{
							sub: alone
								? undefined
								: `On it: ${e.shares.map((s) => this.t.who(s.seat)).join(', ')}.`,
							focus: [MISSION],
							ms: 1500
						}
					);
					break;
				}
				case 'rolled':
					if (!rolled && rolls.length) this.roll(rolls);
					rolled = true;
					break;
				case 'played':
				case 'hired':
					this.card(e, this.drawnAfter(i, e.seat));
					break;
				case 'used': {
					const part = RULES.shipParts.find((m) => m.ability === e.shipPart);
					this.add(
						e.seat,
						this.says(e.seat, 'use', part?.name ?? 'a ship part'),
						[
							{
								kind: 'ring',
								at: 0,
								anchors: [part ? `${matAt(e.seat)} [data-part="${part.id}"]` : matAt(e.seat)],
								seat: e.seat
							},
							this.cue('driftwake.part', e.seat)
						],
						{ sub: part?.text, ms: e.seat === this.t.me ? PLAY.you : PLAY.others }
					);
					break;
				}
				case 'trashed':
					this.add(
						e.seat,
						this.says(e.seat, 'trash', faceName(e.face)),
						[this.cue('driftwake.no', e.seat)],
						{
							sub: 'It leaves their deck for good.'.replace(
								'their',
								e.seat === this.t.me ? 'your' : 'their'
							)
						}
					);
					break;
				case 'done':
					this.ends(e.contract, e.success, i);
					break;
				case 'bought':
					this.buys(e.seat, e.shipPart, e.crew);
					break;
				case 'installed':
					if (!this.#bought.has(e.shipPart)) this.installs(e.seat, e.shipPart);
					break;
				case 'removed':
					this.add(e.seat, this.says(e.seat, 'remove', shipPartDef(e.shipPart).name), [
						this.cue('driftwake.part', e.seat)
					]);
					break;
				case 'claimed':
					this.claims(e.seat, e.objective);
					break;
				case 'forfeit':
					this.add(
						e.seat,
						this.says(e.seat, 'forfeit', 'the game'),
						[this.cue('driftwake.failed')],
						{
							sub: 'A promise about hidden cards was false.',
							ms: 3000
						}
					);
			}
		}
		return this.#out;
	}

	/** Cards drawn by `seat` right after event `i` (a Thruster's two): part of the same step. */
	private drawnAfter(i: number, seat: number): number {
		const next = this.fresh[i + 1];
		return next?.type === 'drew' && next.seat === seat ? next.count : 0;
	}

	// ---- planning --------------------------------------------------------------------------------

	private swapped(seat: number, id: number, paid: boolean) {
		const slot = this.was.board.findIndex((c, i) => c === id && this.now.board[i] !== id);
		const at = `[data-slot="${slot}"]`;
		this.add(
			seat,
			this.says(seat, 'swap', `out ${contract(id).name}`),
			[
				{ kind: 'ring', at: 100, anchors: [at], seat },
				this.cue('driftwake.card', seat),
				...(paid ? [this.tag(seat, 'credits', '−1')] : [])
			],
			{ focus: [at], ms: 1400 }
		);
	}
	private stays(seat: number) {
		this.add(
			seat,
			this.says(seat, 'stay', 'at base'),
			[this.receipt(seat, [this.item('credits', 1)], 200), this.cue('driftwake.credit', seat, 200)],
			{ sub: 'New objectives to choose from, and 1 Credit.', ms: PAID }
		);
	}

	// ---- the mission -----------------------------------------------------------------------------

	private roll(rolls: { seat: number; dice: number[] }[]) {
		const data: Scene = {
			kind: 'roll',
			rolls: rolls.map(({ seat, dice }) => ({ seat, dice })),
			ms: ROLL_MS
		};
		const each = rolls.map((r) => `${this.t.who(r.seat)} ${hazardOf(r.dice)}`);
		const one = rolls.length === 1 ? rolls[0] : null;
		this.add(
			one?.seat ?? null,
			one
				? this.says(one.seat, 'roll', `${hazardOf(one.dice)} hazard`)
				: `Hazard: ${each.join(', ')}`,
			[
				{ kind: 'board', at: 0, ms: ROLL_MS, data },
				...rolls.flatMap((r, i): Part[] => [this.cue('dice.roll', r.seat, 350 + i * 120)]),
				{ kind: 'reveal', at: ROLL_MS - 100, keys: [KEY.dice] }
			],
			{
				sub: 'Each hazard not blocked costs 1 Prestige at the end.',
				focus: [BOARD],
				hold: { [KEY.dice]: true },
				ms: ROLL_MS + 200
			}
		);
	}

	private card(e: Extract<Event, { type: 'played' | 'hired' }>, drew: number) {
		const { seat, face } = e;
		const you = seat === this.t.me;
		const landed = this.now.players[seat].play[this.#told[seat]++] ?? null;
		const kind = kindOf(face);
		const from =
			e.type === 'hired'
				? [`[data-merc="${landed?.card}"]`, '.hire', matAt(seat)]
				: you
					? [`[data-hand="${face}"]`, '[data-hand]', matAt(seat)]
					: [matAt(seat)];
		// what it was played for fills as it lands, on the last card this update plays
		const last = !this.fresh
			.slice(this.fresh.indexOf(e) + 1)
			.some((x) => x.type === 'played' || x.type === 'hired');
		const before = this.was.run?.left;
		const filled =
			last && before && this.now.run
				? REQS.filter((_, i) => before[i] !== this.now.run!.left[i])
				: [];
		const keys = [...(landed ? [KEY.card(landed.card)] : []), ...(filled.length ? [KEY.left] : [])];
		const met =
			last && this.now.run
				? this.now.run.left.every((n) => n <= 0) && before?.some((n) => n > 0)
				: false;
		this.add(
			seat,
			this.says(seat, e.type === 'hired' ? 'hire' : 'play', faceName(face)),
			[
				{
					kind: 'fly',
					at: 0,
					from,
					to: [...(landed ? [`[data-lane="${seat}"] .mini:last-child`] : []), ...laneAt(seat)],
					seat,
					img: paint.face(face, this.t.root),
					card: true
				},
				this.cue('driftwake.card', seat),
				{ kind: 'reveal', at: FLIGHT - 80, keys },
				...(filled.length
					? [
							{
								kind: 'ring',
								at: FLIGHT - 60,
								anchors: filled.map((r) => `[data-need="${r}"]`),
								seat
							} as Part,
							this.cue('driftwake.fill', seat, FLIGHT - 60, 2 ** (this.progress() / 2))
						]
					: []),
				...(met ? [this.cue('driftwake.met', null, FLIGHT + 120)] : [])
			],
			{
				sub: [
					kind ? KIND_TEXT[kind] : crewOf(face)?.text,
					drew && !kind ? `${this.t.who(seat)} drew ${plural(drew, 'card')}.` : ''
				]
					.filter(Boolean)
					.join(' '),
				focus: [`[data-lane="${seat}"]`, MISSION],
				hold: {
					...(landed ? { [KEY.card(landed.card)]: true } : {}),
					...(filled.length && before ? { [KEY.left]: before } : {})
				},
				ms: you ? PLAY.you : PLAY.others
			}
		);
	}
	/** How far along the contract is, 0 to 1: each card played for it sounds a little higher. */
	private progress(): number {
		const run = this.now.run;
		if (!run) return 1;
		const need = contract(run.contract).need.reduce((a, b) => a + b, 0) || 1;
		return 1 - run.left.reduce((a, b) => a + Math.max(0, b), 0) / need;
	}

	/** The result, then who got what: others first, you last. */
	private ends(id: number, success: boolean, from: number) {
		const { was, now } = this;
		const until = this.fresh.findIndex(
			(e, i) => i > from && !['paid', 'hazard', 'drew'].includes(e.type)
		);
		const after = this.fresh.slice(from + 1, until < 0 ? undefined : until);
		const paid = new Map<number, { prestige: number; credits: number; lost: number }>();
		const of = (s: number) => {
			const p = paid.get(s) ?? { prestige: 0, credits: 0, lost: 0 };
			paid.set(s, p);
			return p;
		};
		for (const e of after) {
			if (e.type === 'paid') {
				of(e.seat).prestige += e.prestige;
				of(e.seat).credits += e.credits;
			} else if (e.type === 'hazard') of(e.seat).lost += e.lost;
		}
		const turn = [...othersFirst(now.seats, this.t.me)].filter((s) => {
			const p = paid.get(s);
			return !!p && p.prestige + p.credits + p.lost > 0;
		});
		const run = was.run;
		const hold: Record<string, unknown> = {};
		if (run)
			hold[KEY.mission] = {
				run,
				board: was.board,
				plays: was.players.map((p) => p.play)
			} satisfies HeldMission;
		for (const s of turn)
			hold[KEY.pay(s)] = {
				prestige: was.players[s].prestige,
				credits: was.players[s].credits
			} satisfies HeldSeat;
		const name = contract(id).name;
		this.add(
			null,
			success ? `${name} succeeded` : `${name} failed`,
			[
				{
					kind: 'board',
					at: 0,
					ms: 2300,
					data: { kind: 'result', contract: id, success } satisfies Scene
				},
				this.cue(success ? 'driftwake.done' : 'driftwake.failed'),
				...(success ? [{ kind: 'confetti', at: 250, anchor: MISSION } as Part] : []),
				...(turn.length ? [] : [{ kind: 'reveal', at: 2300, keys: [KEY.mission] } as Part])
			],
			{
				sub: success
					? 'Everyone on it takes their share.'
					: 'It pays nothing. Hazard not blocked still costs Prestige.',
				hold,
				ms: 2400
			}
		);
		turn.forEach((s, k) => this.pays(s, paid.get(s)!, k === turn.length - 1));
	}

	private item(what: 'prestige' | 'credits', n: number): ReceiptItem {
		return {
			img: what === 'prestige' ? paint.prestige(this.t.root) : paint.credits(this.t.root),
			name: what === 'prestige' ? 'Prestige' : Math.abs(n) === 1 ? 'Credit' : 'Credits',
			n
		};
	}
	private receipt(seat: number, items: ReceiptItem[], at: number): Part {
		return { kind: 'receipt', at, seat, anchor: [matAt(seat)], who: this.t.who(seat), items };
	}
	private tag(seat: number, stat: string, text: string, at = 200): Part {
		return { kind: 'tag', at, seat, anchor: statAt(seat, stat), text };
	}

	private pays(s: number, p: { prestige: number; credits: number; lost: number }, last: boolean) {
		const items = [
			...(p.prestige ? [this.item('prestige', p.prestige)] : []),
			...(p.credits ? [this.item('credits', p.credits)] : [])
		];
		const flying = [
			...Array(Math.min(4, p.prestige)).fill(paint.prestige(this.t.root)),
			...Array(Math.min(5, p.credits)).fill(paint.credits(this.t.root))
		] as string[];
		const lost = p.lost ? [this.item('prestige', -p.lost)] : [];
		const down = flying.length ? FLIGHT + 500 : 300;
		const words = [
			p.prestige ? `${p.prestige} Prestige` : '',
			p.credits ? plural(p.credits, 'Credit') : ''
		].filter(Boolean);
		this.add(
			s,
			words.length
				? this.says(s, 'get', words.join(' and '))
				: this.says(s, 'lose', `${p.lost} Prestige`),
			[
				...flying.map((img, i): Part => ({
					kind: 'fly',
					at: i * 80,
					from: [MISSION],
					to: [matAt(s)],
					seat: s,
					img,
					bare: true
				})),
				...(items.length ? [this.receipt(s, items, FLIGHT - 200)] : []),
				...(p.credits || p.prestige
					? [
							{
								kind: 'cue',
								at: FLIGHT - 200,
								cues: countUp(
									p.credits + p.prestige,
									{ tick: 'driftwake.credit', per: 1 },
									this.voice(s)
								).map((c) => c.cue)
							} as Part
						]
					: []),
				...(p.prestige ? [this.cue('driftwake.prestige', s, FLIGHT + 150)] : []),
				...(lost.length
					? [this.receipt(s, [...items, ...lost], down), this.cue('driftwake.hazard', s, down)]
					: []),
				{
					kind: 'reveal',
					at: lost.length ? down : FLIGHT - 150,
					keys: [KEY.pay(s)]
				},
				...(last
					? [{ kind: 'reveal', at: PAID + (lost.length ? 600 : 0), keys: [KEY.mission] } as Part]
					: [])
			],
			{
				sub: p.lost
					? words.length
						? `Hazard not blocked costs ${p.lost} Prestige.`
						: 'That is the hazard not blocked.'
					: undefined,
				focus: [MISSION],
				ms: PAID + (lost.length ? 700 : 0) + (last ? 300 : 0)
			}
		);
	}

	// ---- buying ----------------------------------------------------------------------------------

	private shop(): HeldShop {
		return { armory: this.was.armory, crewRow: this.was.crewRow };
	}
	private buys(seat: number, part: number | null, crew: number | null) {
		const free = this.was.bonus?.[0] === seat;
		if (part !== null) {
			this.#bought.add(part);
			const slot = this.was.armory.indexOf(part);
			this.ship(seat, part, [`[data-armory="${slot}"]`], {
				title: this.says(seat, 'buy', shipPartDef(part).name),
				cost: shipPartDef(part).cost
			});
		} else if (crew !== null) {
			const face = 100 + crew;
			const card = this.was.crewRow.find((c) => c.face === face)?.card;
			const cost = free ? 0 : RULES.crew[crew].cost;
			this.add(
				seat,
				this.says(seat, free ? 'keep' : 'hire', RULES.crew[crew].name),
				[
					{
						kind: 'fly',
						at: 0,
						from: [`[data-crew="${card}"]`, '.decks', '[data-region="board"]'],
						to: [`${matAt(seat)} [data-crewed]`, matAt(seat)],
						seat,
						img: paint.face(face, this.t.root),
						card: true
					},
					this.cue('driftwake.card', seat),
					{ kind: 'reveal', at: 60, keys: [KEY.shop] },
					{ kind: 'reveal', at: FLIGHT - 100, keys: [KEY.ship(seat)] },
					this.cue('driftwake.crew', seat, FLIGHT - 100),
					...(cost ? [this.tag(seat, 'credits', `−${cost}`)] : [])
				],
				{
					sub: RULES.crew[crew].text,
					hold: {
						[KEY.shop]: this.shop(),
						[KEY.ship(seat)]: { crew: this.was.players[seat].crew } satisfies HeldSeat
					},
					ms: seat === this.t.me ? 1300 : 2100
				}
			);
		}
	}
	private installs(seat: number, part: number) {
		this.ship(seat, part, ['.decks', '[data-region="board"]'], {
			title: this.says(seat, 'install', shipPartDef(part).name),
			cost: 0
		});
	}
	private ship(seat: number, part: number, from: string[], o: { title: string; cost: number }) {
		const d = shipPartDef(part);
		const socket = this.now.players[seat].shipParts.indexOf(part);
		const to = [
			...(seat === this.t.me ? [`[data-socket="${socket}"]`] : []),
			`${matAt(seat)} [data-socket="${socket}"]`,
			matAt(seat)
		];
		this.add(
			seat,
			o.title,
			[
				{ kind: 'fly', at: 0, from, to, seat, img: paint.maker(d.maker, this.t.root), bare: true },
				this.cue('driftwake.part', seat),
				{ kind: 'reveal', at: 60, keys: [KEY.shop] },
				{ kind: 'reveal', at: FLIGHT - 100, keys: [KEY.ship(seat)] },
				{ kind: 'stamp', at: FLIGHT - 60, anchor: to[0], seat },
				this.cue('driftwake.install', seat, FLIGHT - 100),
				...(o.cost ? [this.tag(seat, 'credits', `−${o.cost}`)] : [])
			],
			{
				sub: d.text,
				hold: {
					[KEY.shop]: this.shop(),
					[KEY.ship(seat)]: { shipParts: this.was.players[seat].shipParts } satisfies HeldSeat
				},
				ms: seat === this.t.me ? 1500 : 2300
			}
		);
	}

	private claims(seat: number, objective: number) {
		const o = RULES.objectives[objective];
		const before = this.was.players[seat];
		this.add(
			seat,
			this.says(seat, 'claim', o.name),
			[
				{
					kind: 'board',
					at: 0,
					ms: 2600,
					data: { kind: 'claim', seat, objective } satisfies Scene
				},
				this.cue('driftwake.claim', seat),
				{
					kind: 'fly',
					at: 1500,
					from: ['[data-claimed]', '[data-region="board"]'],
					to: [matAt(seat)],
					seat,
					img: paint.prestige(this.t.root),
					bare: true
				},
				this.receipt(seat, [this.item('prestige', 1)], 1500 + FLIGHT - 150),
				this.cue('driftwake.prestige', seat, 1500 + FLIGHT - 150),
				{ kind: 'reveal', at: 1500 + FLIGHT - 100, keys: [KEY.goal(seat)] }
			],
			{
				focus: [BOARD],
				sub: o.text,
				hold: {
					[KEY.goal(seat)]: {
						claimed: before.claimed,
						...(this.fresh.some((e) => e.type === 'done') ? {} : { prestige: before.prestige })
					} satisfies HeldSeat
				},
				ms: 3200
			}
		);
	}
}

/** The end: first place wins. */
export const endCue = (rank: number | undefined): Cue => outcomeCue(rank === 1);
