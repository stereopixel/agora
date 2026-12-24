/**
 * What points were for, in a word or two on their tag (`why`) and in a few more under the caption.
 * The engine logs only who scored how many, so the cause is read from the event before it, and for
 * points a stage of the turn gives (the Eyrie's Dusk, the Company's Dawn) from what changed. Pure,
 * from public knowledge only.
 */
import type { Effect, Event, Minister, PublicView } from '#lib/engine/briarwood.js';
import { buildKind, cardOf, isWanderer, tokenKind } from './data.js';
import { BW } from './symbols.js';

export type Removed = Extract<Event, { type: 'removed' }>;

/** Events that follow a cause without being one: looked past on the way back to it. */
const AFTER = new Set<Event['type']>([
	'scored',
	'regard',
	'damaged',
	'mended',
	'supporter',
	'failed'
]);

/** "eyrie", "2 mills", "3 pieces": the buildings and tokens in a loss. */
export function piecesOf(r: Pick<Removed, 'buildings' | 'tokens'>): string {
	const kinds = [...r.buildings.map(buildKind), ...r.tokens.map(tokenKind)];
	if (!kinds.length) return '';
	const one = kinds.every((k) => k === kinds[0]);
	if (!one) return `${kinds.length} pieces`;
	if (kinds[0] === 'ruin') return 'ruin';
	const [single, many] = BW.of[kinds[0]].name;
	return kinds.length === 1 ? single : `${kinds.length} ${many}`;
}

/** Whether a card with `effect` left `seat`'s play area between the two views. */
export function usedUp(was: PublicView, now: PublicView, seat: number, effect: Effect): boolean {
	const n = (p: PublicView) =>
		(p.players[seat]?.area ?? []).filter((c) => {
			const k = c.face === null ? undefined : cardOf(c.face)?.kind;
			return k?.type === 'persistent' && k.effect === effect;
		}).length;
	return n(was) > n(now);
}

const MINISTER: Partial<Record<Minister, string>> = {
	banker: 'cards banked',
	duchessOfMud: 'tunnels',
	baronOfDirt: 'markets',
	earlOfStone: 'citadels'
};

/** The cause an earlier event gives `seat`; null: that event scores it nothing. */
function from(e: Event, seat: number, nth: number, pub: PublicView): string | null {
	const faction = pub.players[seat]?.faction;
	switch (e.type) {
		case 'placed':
			if (e.seat !== seat || faction === 'eyrie') return null;
			return e.building || e.token
				? piecesOf({
						buildings: e.building ? [e.building] : [],
						tokens: e.token ? [e.token] : []
					})
				: null;
		case 'removed': {
			if (e.faction === faction) return null;
			const what = piecesOf(e);
			if (what && nth === 0) return what;
			return isWanderer(faction) ? 'infamy' : faction === 'eyrie' ? 'the Tyrant' : what || null;
		}
		case 'rolled':
			return 'No Quarter';
		case 'crafted':
			return e.seat === seat ? 'crafted' : null;
		case 'flipped':
			return 'plots';
		case 'exposed':
			return e.seat === seat ? 'plot found' : null;
		case 'swayed':
			return e.seat === seat ? 'minister' : null;
		case 'quest':
			return e.seat === seat ? 'quest' : null;
		case 'explored':
			return e.seat === seat ? 'ruin' : null;
		case 'aided':
			return e.seat === seat ? 'aid' : 'a gift';
		case 'robbed':
			return e.victim === seat ? 'robbed' : null;
		case 'enlisted':
			return e.seat === seat ? 'hired' : null;
		case 'disgraced':
			return e.seat === seat ? 'disgrace' : null;
		default:
			return null;
	}
}

export interface Why {
	/** A word or two; undefined when nothing public says. */
	why?: string;
	/** The event that earned them; null for a stage of the turn, or a card's effect. */
	at: number | null;
}

/** What event `i`, a `scored` one, was for. */
export function whyOf(events: Event[], i: number, was: PublicView, now: PublicView): Why {
	const s = events[i];
	if (s.type !== 'scored') return { at: null };
	const seat = s.seat;
	/** Points of theirs between the cause and this. */
	let nth = 0;
	let j = i - 1;
	for (; j >= 0 && events[j].type !== 'turn'; j--) {
		const e = events[j];
		if (e.type === 'scored' && e.seat === seat) nth++;
		if (AFTER.has(e.type)) continue;
		const w = from(e, seat, nth, now);
		if (w) return { why: w, at: j };
		// one's own losses in the same battle stand between the other side's and the points for them
		if (e.type !== 'removed') break;
	}
	if (j < 0 && was.battle?.stage === 'effects') return { why: 'No Quarter', at: null };
	return { why: byStage(events, i, was, now), at: null };
}

/** Points no event caused: a stage of the turn, or a card's or a minister's effect. */
function byStage(events: Event[], i: number, was: PublicView, now: PublicView): string | undefined {
	const seat = (events[i] as { seat: number }).seat;
	const faction = now.players[seat]?.faction;
	if (usedUp(was, now, seat, 'grandClaim')) return 'glades ruled';
	if (now.closed.length < was.closed.length && was.turn?.seat === seat) return 'path cleared';
	const robbed = (p: PublicView) => p.turn?.used.includes('highwayRobbery') ?? false;
	if (robbed(now) && !robbed(was) && now.turn?.seat !== seat) return 'robbed';
	const minister = now.duchy?.used.filter((m) => !was.duchy?.used.includes(m)).at(-1);
	if (faction === 'duchy' && minister) return MINISTER[minister] ?? 'minister';
	const again = events.slice(0, i).some((e) => e.type === 'scored' && e.seat === seat);
	if (faction === 'eyrie' && !(again && now.board === 'mountain')) return 'eyries';
	if (now.board === 'mountain' && events[i + 1]?.type === 'turn') return 'the Pass';
	if (now.mech?.seat === seat) return 'glades held';
	if (faction === 'company') return 'funds';
	if (faction === 'cult') return 'gardens';
	return undefined;
}

/** "For an eyrie", "For 2 mills", "For the eyries": the line under a caption. */
export function forWhat(whys: string[], mine = false): string | undefined {
	if (!whys.length) return undefined;
	const say = (w: string) => {
		switch (w) {
			case 'crafted':
				return mine ? 'the card you crafted' : 'the card they crafted';
			case 'infamy':
				return 'beating a hostile faction';
			case 'No Quarter':
			case 'aid':
			case 'the Pass':
			case 'the Tyrant':
				return w;
			case 'robbed':
				return mine ? 'the card taken from you' : 'the card taken from them';
			case 'hired':
				return mine ? 'lending your swords' : 'lending their swords';
			case 'disgrace':
				return 'the Bird cards in the Edict';
			case 'plot found':
				return 'guessing the plot';
			case 'path cleared':
				return 'clearing a path';
			case 'timber':
				return 'the timber';
			case 'minister':
				return 'winning over a minister';
		}
		if (/^\d|^a /.test(w)) return w;
		return BY_KIND.has(w) ? `the ${w}` : `${mine ? 'your' : 'their'} ${w}`;
	};
	return `For ${whys.map(say).join(' and ')}`;
}
/** Single pieces and things, said with "the". */
const BY_KIND = new Set<string>([
	...Object.values(BW.of).map((x) => x.name[0]),
	'ruin',
	'quest',
	'glades ruled',
	'glades held',
	'cards banked'
]);
