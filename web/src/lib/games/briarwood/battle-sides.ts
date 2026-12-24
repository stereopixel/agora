/**
 * The two sides of a battle's sheet (`battle.ts`): the pieces each has in the glade, with everyone
 * who fights beside it, and what each loses. Pure.
 */
import type {
	Building,
	Event,
	Faction,
	GladeView,
	PublicView,
	Token
} from '#lib/engine/briarwood.js';
import type { Fight } from './battle.js';
import { WARRIOR_FACTIONS, buildKind, isWanderer, tokenKind, vagabondFor } from './data.js';
import { ART } from './px.js';
import { pieceArt } from './board/px.js';
import { BW, bwPic, warriorPic, type BwSymbol } from './symbols.js';
import type { Removed } from './why.js';

export type Pair<T> = [T, T];
/** Some pieces alike on one side: its picture, how many, and how many of them it loses. */
export interface Unit {
	id: string;
	img?: string;
	/** What they are ("warrior", "warriors"). */
	name: [string, string];
	n: number;
	lost: number;
}
const s = (n: number) => (n === 1 ? '' : 's');
/** A Vagabond's undamaged swords. */
export const swords = (pub: PublicView, f: Faction) =>
	vagabondFor(pub, f)?.items.filter((i) => i.item === 'sword' && !i.damaged).length ?? 0;
export const factionAt = (pub: PublicView, seat: number) =>
	pub.players[seat]?.faction ?? 'marquise';
export const warriorsOf = (g: GladeView | undefined, f: Faction) =>
	g?.warriors[WARRIOR_FACTIONS.indexOf(f)] ?? 0;

/** What falls in a run of events, by side. */
export type Losses = Pair<{ removed: Removed[]; damaged: number }>;
export function lossesOf(run: Event[], f: Fight, pub: PublicView): Losses {
	const out: Losses = [
		{ removed: [], damaged: 0 },
		{ removed: [], damaged: 0 }
	];
	const roles = f.seats.map((x) => factionAt(pub, x));
	for (const e of run) {
		if (e.type === 'removed') {
			const own = roles.indexOf(e.faction);
			out[own >= 0 ? own : f.beside[0].includes(e.faction) ? 0 : 1].removed.push(e);
		} else if (e.type === 'damaged') out[isWanderer(roles[0]) ? 0 : 1].damaged += e.count;
	}
	// two Vagabonds at each other: the attacker's items are damaged first, in event order
	if (roles.every(isWanderer)) {
		const [x, y] = run.filter((e) => e.type === 'damaged');
		if (x && y) {
			out[0].damaged = x.count;
			out[1].damaged = y.count;
		} else if (x && f.hits && f.hits[1] === 0) out.reverse();
	}
	return out;
}

const list = (words: string[]) =>
	words.length < 2 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
/** "2 warriors and an eyrie". */
export function lostWords(removed: Removed[], damaged = 0): string {
	const parts: string[] = [];
	const w = removed.reduce((n, r) => n + r.warriors, 0);
	if (w) parts.push(`${w} warrior${s(w)}`);
	const kinds = new Map<BwSymbol, number>();
	for (const r of removed)
		for (const k of [...r.buildings.map(buildKind), ...r.tokens.map(tokenKind)])
			if (k !== 'ruin') kinds.set(k, (kinds.get(k) ?? 0) + 1);
	for (const [k, n] of kinds) {
		const [one, many] = BW.of[k].name;
		const mass = one === many;
		parts.push(n > 1 ? `${n} ${many}` : mass ? one : `${/^[aeiou]/.test(one) ? 'an' : 'a'} ${one}`);
	}
	if (damaged) parts.push(`${damaged} item${s(damaged)} damaged`);
	return list(parts);
}

/** A side's pieces in the glade, those it loses counted on them. */
export function unitsOf(
	f: Fight,
	k: 0 | 1,
	pub: PublicView,
	g: GladeView,
	lost: Losses[0] | null
): Unit[] {
	const seat = f.seats[k];
	const own = factionAt(pub, seat);
	const units: Unit[] = [];
	const gone = (faction: Faction) =>
		lost?.removed.filter((r) => r.faction === faction).reduce((n, r) => n + r.warriors, 0) ?? 0;
	const army = (faction: Faction, name: [string, string]) => {
		const n = warriorsOf(g, faction);
		const at = pub.players.findIndex((p) => p.faction === faction);
		if (n)
			units.push({
				id: `army-${faction}`,
				img: warriorPic(faction, at),
				name,
				n,
				lost: gone(faction)
			});
	};
	const wanderer = (faction: Faction, name: [string, string]) => {
		const at = pub.players.findIndex((p) => p.faction === faction);
		units.push({ id: `army-${faction}`, img: warriorPic(faction, at), name, n: 1, lost: 0 });
		const n = swords(pub, faction);
		if (n)
			units.push({
				id: `${faction}-sword`,
				img: bwPic('sword'),
				name: ['sword', 'swords'],
				n,
				lost: 0
			});
	};
	if (isWanderer(own)) wanderer(own, ['Vagabond', 'Vagabond']);
	else army(own, ['warrior', 'warriors']);
	for (const x of f.beside[k]) {
		if (x === own) continue;
		if (isWanderer(x)) wanderer(x, ['Arbiter', 'Arbiter']);
		else army(x, x === 'company' ? ['hired otter', 'hired otters'] : ['ally', 'allies']);
	}
	const pieces: (Building | Token)[] = [...g.buildings.filter((b) => b !== 'ruin'), ...g.tokens];
	const mine = new Map<string, Unit>();
	for (const p of pieces) {
		if (ownerOf(p) !== own) continue;
		const kind = kindOf(p);
		const id = pieceArt(p);
		const u = mine.get(kind) ?? {
			id: kind,
			img: ART.href(id, p === 'timber' ? null : seat),
			name: BW.of[kind].name as [string, string],
			n: 0,
			lost: 0
		};
		u.n++;
		mine.set(kind, u);
	}
	for (const r of lost?.removed ?? [])
		for (const p of [...r.buildings, ...r.tokens]) {
			const u = mine.get(kindOf(p));
			if (u) u.lost++;
		}
	return [...units, ...mine.values()];
}
const TOKENS = ['timber', 'dam', 'unrest', 'tunnel', 'plot'];
const isToken = (p: Building | Token): p is Token =>
	typeof p === 'string' ? TOKENS.includes(p) : 'trade' in p;
const kindOf = (p: Building | Token) =>
	(isToken(p) ? tokenKind(p) : buildKind(p)) as Exclude<BwSymbol, 'ruin'>;
const OWNERS: Partial<Record<BwSymbol, Faction>> = {
	mill: 'marquise',
	workshop: 'marquise',
	lodge: 'marquise',
	timber: 'marquise',
	dam: 'marquise',
	eyrie: 'eyrie',
	den: 'alliance',
	unrest: 'alliance',
	garden: 'cult',
	trade: 'company',
	citadel: 'duchy',
	market: 'duchy',
	tunnel: 'duchy',
	plot: 'corvid'
};
const ownerOf = (p: Building | Token) => OWNERS[kindOf(p)];
