/**
 * The final count (R10), told one player at a time, the lowest total first (docs/motion.md): their
 * unfinished towns, their roads, their priories and last their fields, each kind one step. A step
 * says what is being counted (`CountTold`), puts what each feature pays on the map (`Counting`: for
 * a field, on every finished town beside it), and only then adds the points. Pure.
 */
import { CLIMB, voiceOf } from '#lib/audio/cue.js';
import type { Part, Step } from '#lib/design/motion/story.js';
import { LAYOUTS, type Event, type FeatureKind, type PublicView } from '#lib/engine/marchwall.js';
import type { Feature, Member } from '#lib/engine/marchwall.js';
import { hasMember, KIND_NAME, names } from './features.js';
import { MAP, matAt, scoreAt, type Teller } from './story.js';
import { KEY } from './told.js';

type Scored = Extract<Event, { kind: 'scored' }>;

/** One number on the map: what it stands on, when it shows, and what it says. */
export interface Pay {
	members: Member[];
	at: number;
	points: number;
	/** A finished town that pays a field: it is outlined with its number. */
	town: boolean;
}

export interface CountScene {
	kind: 'count';
	/** The step's id: the map keeps drawing one scene while its points land. */
	id: string;
	seat: number;
	/** What is counted: one kind, or a whole player's but the fields when there is a lot to count. */
	kinds: FeatureKind[];
	label: string;
	how: string;
	points: number;
	/** The features themselves, tinted. */
	features: Member[][];
	pays: Pay[];
	/** The points have been added. */
	counted: boolean;
	/** What this player has been given so far; the first is what they had. */
	list: { label: string; points: number }[];
	/** What the bar says until it counts. */
	caption: string;
}

export const KIND_ORDER: readonly FeatureKind[] = ['town', 'road', 'priory', 'field'];
const HOW: Record<FeatureKind, string> = {
	town: '1 a tile, 1 a banner',
	road: '1 a tile',
	priory: '1, and 1 for each tile round it',
	field: '3 for each finished town beside it'
};
const PLURAL: Record<FeatureKind, string> = {
	town: 'unfinished towns',
	road: 'roads',
	priory: 'priories',
	field: 'fields'
};
const nameOf = (kind: FeatureKind, n: number) =>
	n > 1 ? PLURAL[kind] : kind === 'town' ? 'unfinished town' : KIND_NAME[kind];
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** ms at normal pace: read what is counted, see each number, a beat, then the points land. */
const T = { read: 650, gap: 280, pops: 1500, beat: 420, after: 950 };
/** More steps than this and each player's towns, roads and priories are counted together. */
export const MANY = 14;
/** The whole count, about: past it everything goes quicker, but never faster than `LEAST`. */
export const ABOUT = 24000;
const LEAST = 0.75;
/** A moment more than each part lasts, so the next takes over with nothing in between. */
const OVERLAP = 60;

/** The finished towns beside a field, each once (R13.5). */
export function townsBeside(now: PublicView, field: readonly Member[]): Feature[] {
	const out = new Set<Feature>();
	const towns = now.features.filter((f) => f.kind === 'town' && f.gaps === 0);
	for (const { tile, piece } of field) {
		if (typeof piece === 'string' || !('meadow' in piece)) continue;
		const mask = LAYOUTS[now.board[tile].tile].fields[piece.meadow].towns;
		for (let town = 0; mask >> town; town++) {
			const f = mask & (1 << town) && towns.find((x) => hasMember(x, { tile, piece: { town } }));
			if (f) out.add(f);
		}
	}
	const west = (f: Feature) => Math.min(...f.members.map((m) => now.board[m.tile].x));
	return [...out].sort((a, b) => west(a) - west(b));
}

interface Batch {
	seat: number;
	kinds: { kind: FeatureKind; list: Scored[]; points: number }[];
}

const sum = (l: readonly { points: number }[]) => l.reduce((n, e) => n + e.points, 0);

/** Whose, and what of theirs, in the order it is counted. */
export function batches(now: PublicView, last: readonly Scored[]): Batch[] {
	const paid = last.filter((e) => e.points > 0);
	const seats = now.scores.map((_, s) => s).sort((a, b) => now.scores[a] - now.scores[b] || a - b);
	const each = seats.flatMap((seat) =>
		KIND_ORDER.flatMap((kind) => {
			const list = paid.filter((e) => e.feature === kind && e.seats.includes(seat));
			return list.length ? [{ seat, kinds: [{ kind, list, points: sum(list) }] }] : [];
		})
	);
	if (each.length <= MANY) return each;
	return each.reduce<Batch[]>((out, b) => {
		const before = out.at(-1);
		if (before?.seat === b.seat && b.kinds[0].kind !== 'field') before.kinds.push(...b.kinds);
		else out.push(b);
		return out;
	}, []);
}

/** The final count's steps; `last` are the features it scored. */
export function closing(now: PublicView, last: readonly Scored[], t: Teller): Step[] {
	const told = batches(now, last);
	const had = now.scores.map((n, s) => n - sum(last.filter((e) => e.seats.includes(s))));
	const pays = told.map((b) => paysOf(now, b));
	const pops = pays.map((p) => Math.min(T.pops, (p.length - 1) * T.gap));
	const full = pops.reduce((n, p) => n + T.read + p + T.beat + T.after, 0);
	const k = Math.max(LEAST, Math.min(1, ABOUT / full));
	let list: CountScene['list'] = [];

	return told.map(({ seat, kinds }, n) => {
		if (told[n - 1]?.seat !== seat) list = [{ label: 'While playing', points: had[seat] }];
		const before = list;
		const rows = kinds.map((x) => ({
			label: capital(nameOf(x.kind, x.list.length)),
			points: x.points
		}));
		const after = (list = [...list, ...rows]);
		const points = sum(kinds);
		const one = kinds.length === 1 ? kinds[0] : null;
		const what = one ? nameOf(one.kind, one.list.length) : 'unfinished features';
		const caption = `${seat === t.me ? 'Your' : `${t.who(seat)}’s`} ${what}`;
		const step = pays[n].length > 1 ? pops[n] / (pays[n].length - 1) : 0;
		const at = (i: number) => Math.round((T.read + i * step) * k);
		const hit = Math.round((T.read + pops[n] + T.beat) * k);
		const ms = hit + Math.round(T.after * k);
		const voice = voiceOf(seat, t.me, now.seats);
		const id = `${now.seq}-end-${n}`;
		const scene = {
			kind: 'count',
			id,
			seat,
			kinds: kinds.map((x) => x.kind),
			label: one
				? rows[0].label
				: capital(kinds.map((x) => (x.kind === 'town' ? 'towns' : PLURAL[x.kind])).join(', ')),
			how: one
				? HOW[one.kind].replace('beside it', one.list.length > 1 ? 'beside them' : 'beside it')
				: '1 for each tile and banner',
			points,
			features: kinds.flatMap((x) => x.list.map((e) => e.members)),
			pays: pays[n].map((p, i) => ({ ...p, at: at(i) })),
			caption
		} as const;
		const board = (from: number, long: number, counted: boolean): Part => ({
			kind: 'board',
			at: from,
			ms: long + OVERLAP,
			data: { ...scene, counted, list: counted ? after : before } satisfies CountScene
		});
		const key = KEY.pay(1000 + n, seat);
		const parts: Part[] = [
			board(0, hit, false),
			...scene.pays.map((p, i): Part => ({
				kind: 'cue',
				at: p.at,
				cues: [
					{
						id: 'marchwall.point',
						...voice,
						rate: 2 ** (CLIMB[Math.min(i, CLIMB.length - 1)] / 12)
					}
				]
			})),
			board(hit, ms - hit, true),
			{ kind: 'reveal', at: hit, keys: [key] },
			{
				kind: 'tag',
				at: hit,
				seat,
				anchor: scoreAt(seat),
				text: `+${points}`,
				why: one
					? one.list.length > 1
						? `${one.kind === 'priory' ? 'priorie' : one.kind}s`
						: one.kind
					: 'features'
			},
			{ kind: 'cue', at: hit, cues: [{ id: `marchwall.${kinds[0].kind}`, ...voice }] }
		];
		return {
			id,
			seat,
			title: `${caption}: +${points}`,
			sub:
				sharing(
					kinds.flatMap((x) => x.list),
					seat,
					t
				) ?? scene.how,
			focus: [MAP, matAt(seat), '[data-count-told]'],
			hold: { [key]: points },
			parts,
			ms
		};
	});
}

/** Every number a step puts on the map, in the order they show. */
function paysOf(now: PublicView, b: Batch): Omit<Pay, 'at'>[] {
	return b.kinds.flatMap(({ kind, list }) =>
		list.flatMap((e): Omit<Pay, 'at'>[] =>
			kind === 'field'
				? townsBeside(now, e.members).map((f) => ({ members: f.members, points: 3, town: true }))
				: [{ members: e.members, points: e.points, town: false }]
		)
	);
}

/** "One is shared with Basil"; null when they are all this player's own. */
function sharing(list: readonly Scored[], seat: number, t: Teller): string | null {
	const shared = list.filter((e) => e.seats.length > 1);
	if (!shared.length) return null;
	const others = [...new Set(shared.flatMap((e) => e.seats))].filter((s) => s !== seat);
	const n = shared.length === list.length ? (list.length > 1 ? 'All' : 'It') : shared.length;
	const start = n === 'It' ? 'It is' : n === 'All' ? 'All are' : n === 1 ? 'One is' : `${n} are`;
	return `${start} shared with ${names(others, t.who)}`;
}
