/**
 * What just happened at a Hedgerow table, told one thing at a time (docs/motion.md). A turn is one
 * scene on its player's own reserve: the habitat used is lit, each bird that calls steps up, what it
 * does flies to where it goes, and the numbers change as it lands (`before.ts`). Another player's turn
 * ends with what it came to. At the end every score is counted along the birds that earned it
 * (`closing.ts`). Pure.
 */
import { outcomeCue, type Cue } from '#lib/audio/cue.js';
import type { Part, ReceiptItem, Step, Story } from '#lib/design/motion/story.js';
import type { Event, Habitat, PublicView } from '#lib/engine/hedgerow.js';
import { before, rest } from './before.js';
import { closing, type ScoreScene } from './closing.js';
import { bird, spotKey } from './data.js';
import { matAt, spotAt, whatOf, type Where } from './doing.js';
import { grouped, pending, type Told } from './grouped.js';
import { paint } from './paint.js';
import { survey, type SurveyScene } from './surveying.js';
import { HS } from './symbols.js';
import { gains, turnNow, type Gain } from './turn.js';

export interface Teller {
	me: number;
	who: (seat: number) => string;
	root?: string;
	/** The table when the turn being taken began (what a rival's turn came to). */
	start?: PublicView | null;
}

/** What the table draws itself for a step. */
export type Scene =
	| {
			kind: 'reserve';
			/** Whose board; null leaves it as it is. */
			seat: number | null;
			/** The bird at work, or that just came (`spotKey`). */
			lit: string | null;
			/** The habitat being used: the others step back. */
			row: Habitat | null;
			/** The table as it is so far: its numbers change as things land. */
			pub: PublicView;
			/** The dice are being thrown. */
			roll?: boolean;
			/** A bird held up large, to be read; once it goes it flies to `to`. */
			showing?: { bird: number; to: string[] };
	  }
	| SurveyScene
	| ScoreScene;

/** A bird steps up and is seen before it does anything; your own are quicker. */
const LEAD = 550;
const OWN_LEAD = 260;
/** What landed stays to be read; your own are quicker. */
const AFTER = 800;
const OWN_AFTER = 480;
/** What a turn came to, to be read. */
const RECEIPT = 1700;

/** The events `now` has that `was` had not seen (the view keeps the latest). */
export function eventsSince(was: PublicView | null, now: PublicView): Event[] {
	if (!was || now.eventCount <= was.eventCount) return [];
	return now.events.slice(-Math.min(now.events.length, now.eventCount - was.eventCount));
}

export function storyFor(was: PublicView | null, now: PublicView, t: Teller): Story | null {
	if (!was || now.eventCount < was.eventCount) return null;
	const events = eventsSince(was, now);
	const steps: Step[] = [];
	/** What a rival's turn came to, told before the round's goal or whatever follows it. */
	let turn = receipt(was, now, events, t);
	let row = turnNow(was)?.habitat ?? null;
	grouped(events, pending(was), now.ask !== null).forEach((told, i) => {
		const { e } = told;
		if (e.type === 'used') row = e.habitat;
		else if (['played', 'round', 'surveyed', 'planned'].includes(e.type)) row = null;
		if (turn && ['surveyed', 'round', 'planned'].includes(e.type)) {
			steps.push(turn);
			turn = null;
		}
		const step = tell(told, { now, t, row, events, actor: was.current });
		if (step) steps.push({ id: `${was.eventCount + i}`, ...step });
	});
	if (turn) steps.push(turn);
	const ends = !was.finals.length && now.finals.length > 0;
	if (ends) steps.push(...closing(now, t));
	if (!steps.length) return null;
	const own = !ends && events.length > 0 && events.every((e) => 'seat' in e && e.seat === t.me);
	return { steps, summary: steps.map((s) => `${s.title}.`).join(' '), aside: own, own };
}

export const endCue = (won: boolean): Cue => outcomeCue(won);

const GAINED: Record<Gain, readonly [string, string]> = {
	bird: ['bird', 'birds'],
	egg: ['egg', 'eggs'],
	card: ['card', 'cards'],
	stored: ['stored food', 'stored food'],
	tuck: ['tucked card', 'tucked cards'],
	grub: HS.of.grub.name,
	seed: HS.of.seed.name,
	berry: HS.of.berry.name,
	fish: HS.of.fish.name,
	vole: HS.of.vole.name
};

/** "Ada: +2 grubs, +1 egg", once a rival's turn is over. */
function receipt(was: PublicView, now: PublicView, events: Event[], t: Teller): Step | null {
	const seat = was.current;
	const next = events.findIndex((e) => ['surveyed', 'round', 'planned'].includes(e.type));
	if (seat === null || seat === t.me || (next < 0 && now.current === seat)) return null;
	const end = next < 0 ? now : before(now, events.slice(next));
	const got = gains((t.start ?? was).players[seat], end.players[seat]);
	if (!got.length) return null;
	const words = got.map(({ of, n }) => {
		const k = Math.abs(n);
		return `${n > 0 ? '+' : '−'}${k} ${GAINED[of][k === 1 ? 0 : 1]}`;
	});
	const pic = (of: Gain) =>
		of === 'card' || of === 'tuck' || of === 'bird'
			? paint.back('bird', t.root)
			: paint.token(of === 'stored' ? 'seed' : of, t.root);
	const items: ReceiptItem[] = got.map(({ of, n }) => ({ img: pic(of), name: of, n }));
	return {
		id: `turn-${was.eventCount}`,
		seat,
		title: `${t.who(seat)}: ${words.join(', ')}`,
		sub: 'What that turn came to',
		focus: [`[data-band="${seat}"]`],
		parts: [
			board(0, RECEIPT, { seat, lit: null, row: null, pub: end }),
			{ kind: 'receipt', at: 60, seat, anchor: [matAt(seat)], who: t.who(seat), items }
		],
		ms: RECEIPT
	};
}

const board = (
	at: number,
	till: number,
	scene: Omit<Scene & { kind: 'reserve' }, 'kind'>
): Part => ({
	kind: 'board',
	at,
	ms: till - at + 60,
	data: { kind: 'reserve', ...scene } satisfies Scene
});

function tell(told: Told, w: Where): Omit<Step, 'id'> | null {
	const { e, seats, by, first } = told;
	const { now, t } = w;
	if (e.type === 'surveyed') return survey(e, now, t);
	const doing = whatOf(told, w);
	if (!doing) return null;
	const seat = seats.length === 1 ? seats[0] : null;
	const own = seat === t.me && w.actor === t.me;
	/** Where on the board it happens: a spot is in its owner's reserve, a power in its bird's. */
	const home = 'spots' in e || ('spot' in e && e.spot) ? seat : (by?.seat ?? seat);
	const works = by && home === by.seat ? by : null;
	const lead = works && first ? (own ? OWN_LEAD : LEAD) : 0;
	const lands = (doing.lands ?? []).map((at) => lead + at);
	const hit = lands[0] ?? lead;
	const ms = lead + doing.ends + (own ? OWN_AFTER : AFTER);
	const row = home === w.actor ? w.row : null;
	const lit = works ? spotKey(works.spot) : null;

	// the table as it was, one more thing of it at each landing, then as it is after this
	const after = before(now, w.events.slice(told.till + 1), w.events[told.till]);
	const mine = w.events.slice(told.from, told.till + 1);
	const so = (landed: number) =>
		before(
			after,
			mine.map((x) => rest(x, landed)),
			w.events[told.from - 1]
		);
	const { shows } = doing;
	const held = shows ? lead + shows.till : 0;
	/** When what the board shows changes, and to what. */
	const marks = [...new Set([0, ...(shows ? [lead, held] : []), ...lands])].sort((a, b) => a - b);
	const boards = marks.map((from, i) => {
		const landed = lands.filter((x) => x <= from).length;
		return board(from, marks[i + 1] ?? ms, {
			seat: home,
			lit: landed ? (doing.lit ?? lit) : lit,
			row,
			pub: landed === lands.length ? after : so(landed),
			...(doing.roll ? { roll: true } : {}),
			...(shows && from >= lead && from < held
				? { showing: { bird: shows.bird, to: shows.to } }
				: {})
		});
	});
	const at = doing.at ?? (works ? spotAt(works.spot) : null);
	return {
		seat,
		title: doing.title,
		sub: doing.sub ?? (by ? `${bird(by.bird).name}’s power` : undefined),
		// the bird at work stays lit with whatever it does, on the board of whoever it is
		focus: [
			...(home === null ? [] : [`[data-band="${home}"]`]),
			...(doing.focus ?? []),
			...(works ? [spotAt(works.spot)] : [])
		],
		parts: [
			...boards,
			...(first && by ? [{ kind: 'cue' as const, at: 0, cues: [{ id: 'hedgerow.call' }] }] : []),
			...doing.parts.map((p) => ({ ...p, at: p.at + lead })),
			...(at && doing.says
				? [
						{
							kind: 'callout' as const,
							at: hit,
							anchor: at,
							seat: seat ?? home ?? 0,
							text: doing.says,
							img: doing.pic,
							ms: ms - hit
						}
					]
				: [])
		],
		ms
	};
}
