/**
 * What just happened at a Quayside table, as a story (`design/motion/story.ts`, docs/motion.md):
 * from two views, the steps the `Director` plays one at a time, the other players first and you
 * last. In the order things happen in a year:
 *
 * 1. **Deeds kept** (the sealed choices open): one step per player, their flags landing.
 * 2. **A deal struck**: the tiles fly as their pictures, money as coins, and a lot's flag turns
 *    to its new owner.
 * 3. **Shops built** (the sealed plans open): one step per player, each shop dropping onto its
 *    lot, then the business it grew ringed (confetti when it completes).
 * 4. **The year's income**: one step per business, biggest first, and one for each player's
 *    single shops: its plaque on the map, its coins to the owner's card, the card's tag counting
 *    up by what that business paid.
 *
 * Pure. Every anchor is a lot or a card (`[data-lot]`, `[data-mat-seat]`), so motion follows the
 * board as it pans and zooms. The board shows the old state of a lot until its step (`hold`).
 */
import { countUp, voiceOf, type Count, type Cue } from '#lib/audio/cue.js';
import { othersFirst, type Part, type Step, type Story } from '#lib/design/motion/story.js';
import {
	TRADES,
	marksShort,
	type Action,
	type LotState,
	type PrivateView,
	type PublicView
} from '#lib/engine/quayside.js';
import { ART, tradeSprite } from './px.js';
import { QS, qsPic } from './symbols.js';

// ---- the year's income, business by business ----------------------------------------------------

export interface BusinessBeat {
	kind: 'business';
	/** The year that paid, 0-based. */
	year: number;
	owner: number;
	trade: number;
	lots: number[];
	income: number;
	full: number;
	/** True when this is the final year's count before Results. */
	final: boolean;
}

export interface SinglesBeat {
	kind: 'singles';
	/** The year that paid, 0-based. */
	year: number;
	owner: number;
	items: { lot: number; income: number }[];
	total: number;
	/** True when this is the final year's count before Results. */
	final: boolean;
}

/** One business paying (or a player's single shops): what the board's plaque shows. */
export type Beat = BusinessBeat | SinglesBeat;

/**
 * The year's income between two views: one beat per multi-lot paying business (each player's,
 * highest-paying first) and one for each player's single shops. None for the first view or when
 * the game went back.
 */
export function beats(
	was: Pick<PublicView, 'history'> | null,
	pub: Pick<PublicView, 'history' | 'businesses' | 'seats'> & {
		phase?: PublicView['phase'];
		years?: number;
	}
): Beat[] {
	if (!was || pub.history.length <= was.history.length) return [];
	const year = pub.history.length - 1;
	const final = pub.phase === 'finished' || (pub.years !== undefined && year >= pub.years - 1);
	const out: Beat[] = [];
	for (let seat = 0; seat < pub.seats; seat++) {
		const own = pub.businesses.filter((b) => b.owner === seat && b.income > 0);
		const multi = own.filter((b) => b.lots.length > 1).sort((a, b) => b.income - a.income);
		for (const b of multi)
			out.push({
				kind: 'business',
				year,
				owner: seat,
				trade: b.trade,
				lots: b.lots,
				income: b.income,
				full: TRADES[b.trade].full,
				final
			});
		const singles = own.filter((b) => b.lots.length === 1);
		if (singles.length)
			out.push({
				kind: 'singles',
				year,
				owner: seat,
				items: singles.map((s) => ({ lot: s.lots[0], income: s.income })),
				total: singles.reduce((sum, s) => sum + s.income, 0),
				final
			});
	}
	return out;
}

// ---- anchors and pieces ---------------------------------------------------------------------

export const lotAt = (lot: number) => `[data-lot="${lot}"]`;
const matAt = (seat: number) => `[data-mat-seat="${seat}"]`;
/**
 * Where a seat's income shows: on your own card the line under your money, on the others' their
 * whole score (it is their income); else the card.
 */
const scoreAt = (seat: number, me: number) => [
	...(seat === me ? [`${matAt(seat)} .score small`] : []),
	`${matAt(seat)} .score`,
	matAt(seat)
];
/** Where a seat's tiles of a trade are: your hand, or their card's tile row; else their card. */
const tileAt = (seat: number, trade: number, me: number) => [
	...(seat === me ? [`[data-hand] [data-tile="${trade}"]`] : []),
	`${matAt(seat)} [data-tile="${trade}"]`,
	matAt(seat)
];
const tilePic = (trade: number) => ART.href(tradeSprite(trade), null);
const COIN = QS.of.money.glyph.d;

/** Ms one shop takes to land in a build step. */
const LAND_MS = 480;
/** Ms between the coins of a player's single shops. */
const COIN_GAP = 140;
/** Most coins a single-shop step sends, so a big town stays readable. */
const MAX_COINS = 6;

export interface Names {
	me: number;
	/** "Ada"; "You" for you. */
	name: (seat: number) => string;
}

const isMe = (n: Names, s: number) => s === n.me;
/** "Ada builds" / "You build". */
const does = (n: Names, s: number, verb: string, verbs: string) =>
	isMe(n, s) ? `You ${verb}` : `${n.name(s)} ${verbs}`;
/** "Ada’s" / "Your". */
const whose = (n: Names, s: number) => (isMe(n, s) ? 'Your' : `${n.name(s)}’s`);
const plural = (k: number, one: string, many = one + 's') => `${k} ${k === 1 ? one : many}`;
const voice = (s: number, n: Names, seats: number) => voiceOf(s, n.me, seats);
/** Income counts up: a tick per 20k, the till's bell from 100k (`countUp`). */
export const COUNT: Count = {
	tick: 'quayside.tick',
	per: 20_000,
	till: { id: 'quayside.till', from: 100_000 }
};
/** When the coin reaches the card and the count starts. */
const LANDS = 1000;

/**
 * `amount` counting up on a seat's card from `before`, from `at`: the ticks' sounds and the
 * card's tag rolling with them. Returns where the count ends.
 */
function counted(
	parts: Part[],
	at: number,
	s: number,
	n: Names,
	seats: number,
	before: number,
	amount: number
): number {
	const ticks = countUp(amount, COUNT, voice(s, n, seats));
	const cues: Cue[] = ticks.map((t) => t.cue);
	parts.push({ at, kind: 'cue', cues });
	for (const t of ticks)
		parts.push({
			at: at + t.at,
			kind: 'tag',
			seat: s,
			anchor: scoreAt(s, n.me),
			text: `+${marksShort(before + t.value)}`
		});
	return at + (ticks.at(-1)?.at ?? 0);
}

export type StoryView = Pick<
	PublicView,
	'seats' | 'year' | 'years' | 'phase' | 'lots' | 'businesses' | 'history' | 'deals' | 'tileTrades'
>;

// ---- the story --------------------------------------------------------------------------------

/** The story between two views; null when nothing worth telling happened (or the first view). */
export function storyFor(was: StoryView | null, now: StoryView, n: Names): Story | null {
	if (!was || now.year < was.year || now.lots.length !== was.lots.length) return null;
	const order = othersFirst(now.seats, n.me);
	const steps: Step[] = [
		...keptSteps(was, now, order, n),
		...dealSteps(was, now, n),
		...buildSteps(was, now, order, n),
		...payoutSteps(was, now, order, n)
	];
	if (!steps.length) return null;
	// the year being told: the new one starts once its last step has played
	if (now.year > was.year) {
		const first = steps[0];
		const end = steps.at(-1)!;
		first.hold = { ...first.hold, [YEAR]: was.year };
		end.parts = [...end.parts, { at: Math.max(0, end.ms - 150), kind: 'reveal', keys: [YEAR] }];
	}
	return { steps, summary: summaryOf(was, now, steps), aside: isAside(was, now) };
}

/** The held key for the year a story is telling (`heldYear`). */
const YEAR = 'year';
/** The year to show: the one still being told, or the view's. */
export function heldYear(year: number, held: ReadonlyMap<string, unknown>): number {
	return (held.get(YEAR) as number | undefined) ?? year;
}

/**
 * A trade done while trading goes on is an aside: it plays over the live table, so the offer
 * you're making and the ones waiting for you stay live. Anything that moves the year on (the
 * kept deeds, the end of trading, the builds, the payout) is a scene: the table shows it until
 * it has been told, and only then the next phase's hand and prompt.
 */
export function isAside(was: StoryView, now: StoryView): boolean {
	return was.phase === 'trading' && now.phase === 'trading' && was.year === now.year;
}

function keptSteps(was: StoryView, now: StoryView, order: number[], n: Names): Step[] {
	const out: Step[] = [];
	for (const s of order) {
		const lots = now.lots.flatMap((l, i) =>
			l.owner === s && l.shop === null && was.lots[i].owner === null ? [i] : []
		);
		if (!lots.length) continue;
		const parts: Part[] = [
			{ at: 0, kind: 'cue', cues: [{ id: 'quayside.deed', ...voice(s, n, now.seats) }] }
		];
		lots.forEach((lot, k) => {
			const at = 150 + k * 260;
			parts.push({ at, kind: 'reveal', keys: [`lot:${lot}`] });
			parts.push({ at, kind: 'stamp', anchor: lotAt(lot), seat: s });
		});
		out.push({
			id: `kept-${now.year}-${s}`,
			seat: s,
			title: `${does(n, s, 'take', 'takes')} ${plural(lots.length, 'lot')}`,
			sub: `Lots ${lots.map((l) => l + 1).join(', ')}`,
			focus: lots.map(lotAt),
			hold: Object.fromEntries(lots.map((l) => [`lot:${l}`, was.lots[l]])),
			parts,
			ms: 150 + lots.length * 260 + 650
		});
	}
	return out;
}

function dealSteps(was: StoryView, now: StoryView, n: Names): Step[] {
	const out: Step[] = [];
	const tradeOf = (card: number) => now.tileTrades.find(([c]) => c === card)?.[1] ?? null;
	for (const [k, deal] of now.deals.slice(was.deals.length).entries()) {
		const o = deal.offer;
		const a = o.from;
		const b = o.to;
		if (b === null) continue;
		const parts: Part[] = [
			{ at: 0, kind: 'cue', cues: [{ id: 'quayside.deal', ...voice(a, n, now.seats) }] }
		];
		const hold: Record<string, LotState> = {};
		const said: string[] = [];
		let at = 150;
		const side = (from: number, to: number, bundle: typeof o.give, trades: number[]) => {
			const items: string[] = [];
			const tiles = [...bundle.tiles.map(tradeOf), ...trades].filter(
				(t): t is number => t !== null
			);
			for (const t of tiles) {
				parts.push({
					at,
					kind: 'fly',
					from: tileAt(from, t, n.me),
					to: tileAt(to, t, n.me),
					seat: from,
					img: tilePic(t)
				});
				items.push(`a ${TRADES[t].name} tile`);
				at += 160;
			}
			if (bundle.money > 0) {
				parts.push({
					at,
					kind: 'fly',
					from: scoreAt(from, n.me),
					to: scoreAt(to, n.me),
					seat: from,
					icon: COIN
				});
				parts.push({
					at: at + 850,
					kind: 'tag',
					seat: to,
					anchor: scoreAt(to, n.me),
					text: `+${marksShort(bundle.money)}`
				});
				parts.push({
					at,
					kind: 'tag',
					seat: from,
					anchor: scoreAt(from, n.me),
					text: `−${marksShort(bundle.money)}`
				});
				items.push(marksShort(bundle.money));
				at += 160;
			}
			for (const lot of bundle.lots) {
				hold[`lot:${lot}`] = was.lots[lot];
				parts.push({
					at,
					kind: 'fly',
					from: [lotAt(lot)],
					to: [matAt(to)],
					seat: to,
					img: qsPic('lot', to)
				});
				parts.push({ at: at + 100, kind: 'reveal', keys: [`lot:${lot}`] });
				parts.push({ at: at + 100, kind: 'stamp', anchor: lotAt(lot), seat: to });
				items.push(`lot ${lot + 1}`);
				at += 160;
			}
			said.push(
				`${isMe(n, from) ? 'You give' : `${n.name(from)} gives`} ${items.join(', ') || 'nothing'}`
			);
		};
		side(a, b, o.give, []);
		side(b, a, o.take, []);
		const lots = [...o.give.lots, ...o.take.lots];
		out.push({
			id: `deal-${now.year}-${was.deals.length + k}`,
			seat: a,
			title:
				isMe(n, a) || isMe(n, b)
					? `You trade with ${n.name(isMe(n, a) ? b : a)}`
					: `${n.name(a)} and ${n.name(b)} trade`,
			sub: said.join(' · '),
			focus: [matAt(b), ...lots.map(lotAt)],
			hold,
			parts,
			ms: at + 1100
		});
	}
	return out;
}

function buildSteps(was: StoryView, now: StoryView, order: number[], n: Names): Step[] {
	const out: Step[] = [];
	const builders = order.filter((s) =>
		now.lots.some((l, i) => l.owner === s && l.shop !== null && was.lots[i].shop === null)
	);
	for (const s of builders) {
		const lots = now.lots.flatMap((l, i) =>
			l.owner === s && l.shop !== null && was.lots[i].shop === null ? [i] : []
		);
		const parts: Part[] = [];
		if (builders.length > 1 && s === builders[0])
			parts.push({ at: 0, kind: 'cue', cues: [{ id: 'quayside.reveal' }] });
		lots.forEach((lot, k) => {
			const at = 150 + k * LAND_MS;
			parts.push({ at, kind: 'reveal', keys: [`lot:${lot}`] });
			parts.push({ at, kind: 'stamp', anchor: lotAt(lot), seat: s });
			parts.push({ at, kind: 'cue', cues: [{ id: 'quayside.build', ...voice(s, n, now.seats) }] });
		});
		// the businesses these shops grew (more than one shop), biggest first
		const grown = now.businesses
			.filter((b) => b.owner === s && b.lots.length > 1 && b.lots.some((l) => lots.includes(l)))
			.sort((x, y) => y.lots.length - x.lots.length);
		let t = 150 + lots.length * LAND_MS;
		for (const b of grown) {
			parts.push({ at: t, kind: 'ring', anchors: b.lots.map(lotAt), seat: s });
			if (b.lots.length >= TRADES[b.trade].full) {
				parts.push({ at: t + 200, kind: 'confetti', anchor: lotAt(b.lots[0]) });
				parts.push({
					at: t + 200,
					kind: 'cue',
					cues: [{ id: 'quayside.done', ...voice(s, n, now.seats) }]
				});
			} else
				parts.push({
					at: t,
					kind: 'cue',
					cues: [{ id: 'quayside.grow', ...voice(s, n, now.seats) }]
				});
			t += 450;
		}
		const names = lots.map((l) => TRADES[now.lots[l].shop!].name);
		const big = grown[0];
		const sub = big
			? big.lots.length >= TRADES[big.trade].full
				? `${TRADES[big.trade].name} complete: all ${big.lots.length} shops`
				: `${TRADES[big.trade].name} grows to ${big.lots.length} of ${TRADES[big.trade].full}`
			: `${names.join(' and ')}, ${lots.length === 1 ? 'a single shop' : 'single shops'}`;
		out.push({
			id: `build-${now.year}-${s}`,
			seat: s,
			title: `${does(n, s, 'build', 'builds')} ${lots.length === 1 ? `a ${names[0]}` : plural(lots.length, 'shop')}`,
			sub,
			focus: [...new Set([...lots, ...grown.flatMap((b) => b.lots)])].map(lotAt),
			hold: Object.fromEntries(lots.map((l) => [`lot:${l}`, was.lots[l]])),
			parts,
			ms: t + (grown.length ? 900 : 550)
		});
	}
	return out;
}

function payoutSteps(was: StoryView, now: StoryView, order: number[], n: Names): Step[] {
	const all = beats(was, now);
	const out: Step[] = [];
	for (const s of order) {
		let sum = 0;
		const total = all
			.filter((b) => b.owner === s)
			.reduce((t, b) => t + (b.kind === 'business' ? b.income : b.total), 0);
		for (const beat of all.filter((b) => b.owner === s)) {
			const parts: Part[] = [{ at: 0, kind: 'board', ms: 1500, data: beat }];
			let ms: number;
			let title: string;
			let lots: number[];
			if (beat.kind === 'business') {
				parts.push({
					at: 150,
					kind: 'fly',
					from: [lotAt(beat.lots[0])],
					to: scoreAt(s, n.me),
					seat: s,
					icon: COIN
				});
				const end = counted(parts, LANDS, s, n, now.seats, sum, beat.income);
				sum += beat.income;
				title = `${whose(n, s)} ${TRADES[beat.trade].name} +${marksShort(beat.income)}`;
				lots = beat.lots;
				ms = Math.max(1350, end + 450);
			} else {
				const items = beat.items.slice(0, MAX_COINS);
				items.forEach((item, k) => {
					parts.push({
						at: 150 + k * COIN_GAP,
						kind: 'fly',
						from: [lotAt(item.lot)],
						to: scoreAt(s, n.me),
						seat: s,
						icon: COIN
					});
				});
				// the wave's sum counts up as the coins land
				const end = counted(parts, LANDS, s, n, now.seats, sum, beat.total);
				sum += beat.total;
				title = `${whose(n, s)} ${plural(beat.items.length, 'single shop')} +${marksShort(beat.total)}`;
				lots = beat.items.map((i) => i.lot);
				ms = Math.max(1350 + items.length * COIN_GAP, end + 450);
			}
			out.push({
				id: `pay-${beat.year}-${s}-${out.length}`,
				seat: s,
				title,
				sub:
					beat.kind === 'business'
						? `${beat.lots.length} of ${beat.full} shops${beat.lots.length >= beat.full ? ', complete' : ''} · ${isMe(n, s) ? 'you' : n.name(s)}: +${marksShort(sum)} of +${marksShort(total)} this year`
						: `${isMe(n, s) ? 'You' : n.name(s)}: +${marksShort(sum)} of +${marksShort(total)} this year`,
				focus: lots.map(lotAt),
				parts,
				ms
			});
		}
	}
	return out;
}

function summaryOf(was: StoryView, now: StoryView, steps: Step[]): string {
	const bits: string[] = [];
	const kept = steps.filter((s) => s.id.startsWith('kept-')).length;
	if (kept) bits.push('Everyone’s deeds are on the map');
	const deals = now.deals.length - was.deals.length;
	if (deals) bits.push(deals === 1 ? 'A deal was struck' : `${deals} deals were struck`);
	const built = now.lots.filter((l, i) => l.shop !== null && was.lots[i].shop === null).length;
	if (built) bits.push(`${plural(built, 'shop')} built`);
	if (now.history.length > was.history.length) {
		const paid = (now.history.at(-1) ?? []).reduce((t, x) => t + x, 0);
		bits.push(`year ${now.history.length} paid ${marksShort(paid)}`);
	}
	const line = bits.join(', ');
	return line.charAt(0).toUpperCase() + line.slice(1);
}

/** The board's lots with what the story still holds back (`Director.held`). */
export function heldLots(
	lots: readonly LotState[],
	held: ReadonlyMap<string, unknown>
): LotState[] {
	if (!held.size) return lots as LotState[];
	return lots.map((l, i) => (held.get(`lot:${i}`) as LotState | undefined) ?? l);
}

/** The lots that just landed (`Director.landed`), in landing order, for the board's drop-in. */
export function landedLots(keys: readonly string[]): number[] {
	return keys.flatMap((k) => (k.startsWith('lot:') ? [Number(k.slice(4))] : []));
}

/** The businesses as the board should outline them while lots are held back. */
export function heldBusinesses<B extends { lots: number[] }>(
	businesses: readonly B[],
	held: ReadonlyMap<string, unknown>
): B[] {
	if (!held.size) return businesses as B[];
	return businesses
		.map((b) => ({ ...b, lots: b.lots.filter((l) => !held.has(`lot:${l}`)) }))
		.filter((b) => b.lots.length > 0);
}

/**
 * The scene to show while the update from `was` to `now` is told, given the table's latest
 * (`live`). An update that also deals next year (the last build ends the year at once) tells the
 * year that ended: still building, last year's kept marks, no deeds in hand and nothing to do, so
 * next year's deeds and prompt wait for the story's end. Any other update shows as it is.
 */
export function sceneFor<
	P extends Pick<PublicView, 'phase' | 'year' | 'kept'>,
	V extends { deeds: unknown[] },
	L extends unknown[]
>(
	was: Pick<PublicView, 'year' | 'kept'> | null,
	now: Pick<PublicView, 'year'>,
	live: { pub: P | null; priv: V | null; legal: L }
): { pub: P | null; priv: V | null; legal: L } {
	if (!was || !live.pub || now.year <= was.year) return live;
	return {
		pub: { ...live.pub, phase: 'building', year: was.year, kept: was.kept },
		priv: live.priv ? { ...live.priv, deeds: [] } : null,
		legal: [] as unknown as L
	};
}

/** The game opens by naming your colour (seats change every game): an aside on your card. */
export function colourAside(me: number, colour: string): Story {
	return {
		aside: true,
		summary: `You are ${colour} this game`,
		steps: [
			{
				id: 'your-colour',
				seat: me,
				title: `You are ${colour}`,
				sub: 'Your colour this game. Your lots wear your picture.',
				focus: [],
				parts: [],
				ms: 2400
			}
		]
	};
}

/** What the table shows: the latest update, or the one being told. */
export interface Shown {
	pub: PublicView | null;
	priv: PrivateView | null;
	legal: Action[];
}
