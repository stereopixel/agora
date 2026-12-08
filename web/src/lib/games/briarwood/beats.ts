/**
 * What just happened at a Briarwood table, from the public event list alone: the beats that play
 * over the woods one at a time (a battle's roll and losses, an ambush, an uprising, a ruin, a
 * quest…), what changed on each mat (points and cards, as pills and flights), and the glades
 * where others just did something. Pure: `events.svelte.ts` plays it, `sounds.ts` voices it.
 */
import type {
	Building,
	Event,
	Faction,
	Item,
	Move,
	Standing,
	Token
} from '#lib/engine/briarwood.js';

export interface Loss {
	faction: Faction;
	warriors: number;
	buildings: Building[];
	tokens: Token[];
}

export type Beat =
	| {
			kind: 'battle';
			/** Null when the declaration has scrolled out of the events kept. */
			glade: number | null;
			attacker: number | null;
			defender: number | null;
			dice: [number, number];
			/** Hits dealt by the attacker and by the defender. */
			hits: [number, number];
			losses: Loss[];
	  }
	| { kind: 'ambush'; seat: number; foiled: boolean }
	| { kind: 'uprising'; seat: number; glade: number }
	| { kind: 'explored'; seat: number; glade: number; item: Item | null }
	| { kind: 'quest'; seat: number; face: number }
	| { kind: 'disgraced'; seat: number; lost: number }
	| { kind: 'dominance'; seat: number; face: number }
	| { kind: 'coalition'; seat: number; partner: number }
	/** A faction turned hostile to the Vagabond, or became its ally. */
	| { kind: 'regard'; faction: Faction; standing: Extract<Standing, 'hostile' | 'allied'> }
	| { kind: 'forfeit'; seat: number }
	| { kind: 'crafted'; seat: number; face: number }
	| { kind: 'turn'; seat: number };

/** What just arrived in a glade, to float over it for a moment. */
export interface Pop {
	glade: number;
	seat: number;
	text: string;
}

/** Something of one kind a seat gained (or, negative, gave up). */
export interface Part {
	kind: 'point' | 'card' | 'supporter';
	n: number;
}
/** A card on its way: from a seat, or from the deck or the discards by the board. */
export interface Trip {
	from: number | 'board';
	to: number;
	kind: 'card' | 'supporter';
}
export interface Happened {
	beats: Beat[];
	/** Per seat, summed by kind; seats with nothing are left out. */
	gains: Map<number, Part[]>;
	trips: Trip[];
	/** Glades where something was just placed or moved to, and where pieces were lost. */
	placed: number[];
	hit: number[];
	/** The moves, to draw as arrows for a moment. */
	trail: Move[];
	pops: Pop[];
}

/** At most this many cards fly for one draw. */
const FLOCK = 3;

/**
 * Reads the last `fresh` of `events` (all the view keeps, oldest first) for seat `me`; the older
 * ones only say which battle a roll belongs to.
 */
export function happened(events: Event[], fresh: number, me: number): Happened {
	const out: Happened = {
		beats: [],
		gains: new Map(),
		trips: [],
		placed: [],
		hit: [],
		trail: [],
		pops: []
	};
	const gain = (seat: number, kind: Part['kind'], n: number) => {
		const parts = out.gains.get(seat) ?? [];
		const p = parts.find((x) => x.kind === kind);
		if (p) p.n += n;
		else parts.push({ kind, n });
		out.gains.set(seat, parts);
	};
	const mark = (list: number[], glade: number) => {
		if (!list.includes(glade)) list.push(glade);
	};
	const start = Math.max(0, events.length - fresh);
	let battle: Extract<Event, { type: 'battle' }> | null = null;
	/** The roll whose losses are still coming in. */
	let rolled: Extract<Beat, { kind: 'battle' }> | null = null;

	for (let i = 0; i < events.length; i++) {
		const e = events[i];
		if (e.type === 'battle') battle = e;
		if (i < start) continue;
		if (e.type === 'battle' || e.type === 'turn') rolled = null;
		switch (e.type) {
			case 'rolled':
				rolled = {
					kind: 'battle',
					glade: battle?.glade ?? null,
					attacker: battle?.attacker ?? null,
					defender: battle?.defender ?? null,
					dice: e.dice,
					hits: [e.attacker, e.defender],
					losses: []
				};
				out.beats.push(rolled);
				break;
			case 'removed': {
				mark(out.hit, e.glade);
				const { faction, warriors, buildings, tokens } = e;
				if (rolled && rolled.glade === e.glade)
					rolled.losses.push({ faction, warriors, buildings, tokens });
				break;
			}
			case 'ambushed':
				out.beats.push({ kind: 'ambush', seat: e.seat, foiled: e.foiled });
				break;
			case 'uprising':
				out.beats.push({ kind: 'uprising', seat: e.seat, glade: e.glade });
				break;
			case 'explored':
				out.beats.push({ kind: 'explored', seat: e.seat, glade: e.glade, item: e.item });
				break;
			case 'quest':
				out.beats.push({ kind: 'quest', seat: e.seat, face: e.face });
				break;
			case 'disgraced':
				out.beats.push({ kind: 'disgraced', seat: e.seat, lost: e.lost });
				break;
			case 'dominance':
				out.beats.push({ kind: 'dominance', seat: e.seat, face: e.face });
				break;
			case 'coalition':
				out.beats.push({ kind: 'coalition', seat: e.seat, partner: e.partner });
				break;
			case 'regard':
				if (e.standing === 'hostile' || e.standing === 'allied')
					out.beats.push({ kind: 'regard', faction: e.faction, standing: e.standing });
				break;
			case 'forfeit':
				out.beats.push({ kind: 'forfeit', seat: e.seat });
				break;
			case 'scored':
				gain(e.seat, 'point', e.points);
				break;
			case 'drew':
				gain(e.seat, 'card', e.count);
				for (let k = 0; k < Math.min(e.count, FLOCK); k++)
					out.trips.push({ from: 'board', to: e.seat, kind: 'card' });
				break;
			case 'took':
				gain(e.seat, 'card', 1);
				out.trips.push({ from: 'board', to: e.seat, kind: 'card' });
				break;
			case 'robbed':
				gain(e.victim, 'card', -1);
				gain(e.thief, 'card', 1);
				out.trips.push({ from: e.victim, to: e.thief, kind: 'card' });
				break;
			case 'aided':
				gain(e.seat, 'card', -1);
				gain(e.target, 'card', 1);
				out.trips.push({ from: e.seat, to: e.target, kind: 'card' });
				break;
			case 'supporter':
				gain(e.seat, 'supporter', 1);
				out.trips.push({ from: 'board', to: e.seat, kind: 'supporter' });
				break;
			case 'discarded':
				gain(e.seat, 'card', -e.faces.length);
				break;
			case 'edict':
				gain(e.seat, 'card', -e.faces.length);
				break;
			case 'moved':
				mark(out.placed, e.to);
				out.trail.push({ from: e.from, to: e.to, count: e.count });
				out.pops.push({ glade: e.to, seat: e.seat, text: `+${e.count}` });
				break;
			case 'placed':
				mark(out.placed, e.glade);
				out.pops.push({
					glade: e.glade,
					seat: e.seat,
					text: e.warriors ? `+${e.warriors}` : `+ ${e.building ?? e.token}`
				});
				break;
			case 'wandered':
				if ('glade' in e.to) mark(out.placed, e.to.glade);
				break;
			case 'crafted':
				out.beats.push({ kind: 'crafted', seat: e.seat, face: e.face });
				break;
			case 'turn':
				out.beats.push({ kind: 'turn', seat: e.seat });
				break;
		}
	}
	for (const [seat, parts] of out.gains) {
		const left = parts.filter((p) => p.n !== 0);
		if (left.length) out.gains.set(seat, left);
		else out.gains.delete(seat);
	}
	return out;
}
