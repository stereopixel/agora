/**
 * A battle as its sheet tells it (`BattleSheet.svelte`, RULES.md R4.3): who fights whom and with
 * what, which die went to whom (the attacker takes the higher, but the Alliance defending does,
 * R8.2.2), why a side hits less or more than its die, and what each side loses. The engine's
 * `rolled` event has the rolled hits after their limit; the rest is counted here as it counts them
 * (R4.3.5), from public knowledge only. Pure.
 */
import type { Battle, Event, Faction, GladeView, PublicView } from '#lib/engine/briarwood.js';
import {
	factionAt,
	lostWords,
	swords,
	unitsOf,
	warriorsOf,
	type Losses,
	type Pair,
	type Unit
} from './battle-sides.js';
import { FACTION_SHORT, isWanderer } from './data.js';
import { usedUp } from './why.js';

export interface Side {
	seat: number;
	faction: Faction;
	units: Unit[];
	/** The die it was given; null before the roll. */
	die: number | null;
	/** Which of the two it got, when they differ. */
	got: 'higher' | 'lower' | null;
	/** Hits it deals, limits and extras counted; null before they are known. */
	hits: number | null;
	/** Why that isn't the die: "Only 2 can hit", "+1 No Quarter". */
	notes: string[];
	/** What it loses, in words; null until it is said. */
	loss: string | null;
}
export type SheetStage = 'meet' | 'ambush' | 'dice' | 'loss';
export interface Sheet {
	kind: 'battle';
	glade: number;
	stage: SheetStage;
	/** Attacker first. */
	sides: Pair<Side>;
}

/** The battle a story is telling. */
export interface Fight {
	glade: number;
	seats: Pair<number>;
	ambush: 'hits' | 'foiled' | null;
	dice: Pair<number> | null;
	/** Rolled hits, limited by who can deal them. */
	rolled: Pair<number>;
	hits: Pair<number> | null;
	notes: Pair<string[]>;
	/** Factions fighting beside each side: allies, hired otters, the Arbiter. */
	beside: Pair<Faction[]>;
}

/** Whom the hired otters fight for (RV11.2.7.III): the player on turn, against anyone but them. */
function hired(pub: PublicView, seats: Pair<number>): Pair<boolean> {
	const h = pub.company?.hired && pub.turn ? factionAt(pub, pub.turn.seat) : null;
	const sides = seats.map((x) => factionAt(pub, x));
	if (!h || isWanderer(h) || sides.includes('company')) return [false, false];
	return [sides[0] === h, sides[1] === h];
}

export function openFight(
	e: Extract<Event, { type: 'battle' }>,
	pub: PublicView,
	b: Battle | null = null
): Fight {
	const seats: Pair<number> = [e.attacker, e.defender];
	const otters = hired(pub, seats).map((x): Faction[] => (x ? ['company'] : [])) as Pair<Faction[]>;
	if (b?.allies) otters[0].push(b.allies);
	if (b?.protector) otters[1].push(b.protector);
	return {
		glade: e.glade,
		seats,
		ambush: null,
		dice: null,
		rolled: [0, 0],
		hits: null,
		notes: [[], []],
		beside: otters
	};
}

/** Which die each side was given, attacker first. */
export function diceFor(dice: Pair<number>, defender: Faction): Pair<number> {
	const hi = Math.max(...dice);
	const lo = Math.min(...dice);
	return defender === 'alliance' ? [lo, hi] : [hi, lo];
}

/** What changed the hits between the roll and the count, seen in the battle or in `was`→`now`. */
interface Used {
	quarter: boolean;
	tunnellers: boolean;
	armour: Pair<boolean>;
}
export function usedIn(was: PublicView, now: PublicView, f: Fight, events: Event[]): Used {
	const [a, d] = f.seats;
	const firstLoss = events.findIndex((e) => e.type === 'removed' || e.type === 'damaged');
	const before = firstLoss < 0 ? events : events.slice(0, firstLoss);
	const b = was.battle;
	return {
		quarter:
			(was.battle?.stage === 'effects' &&
				before.some((e) => e.type === 'scored' && e.seat === d)) ||
			// taken in an earlier answer of this battle
			(b?.stage === 'effects' && b.extra[0] > marshal(was, a)),
		tunnellers: usedUp(was, now, d, 'tunnellers'),
		armour: [
			!!b?.armour[0] || usedUp(was, now, a, 'barkArmour'),
			!!b?.armour[1] || usedUp(was, now, d, 'barkArmour')
		]
	};
}
const marshal = (pub: PublicView, seat: number) =>
	Number(factionAt(pub, seat) === 'eyrie' && pub.eyrie?.lord === 'marshal');
export const NOTHING_USED: Used = { quarter: false, tunnellers: false, armour: [false, false] };

/** Counts the hits once the dice are down (R4.3.5), with what each side did about them. */
export function countHits(f: Fight, pub: PublicView, g: GladeView, used: Used): Fight {
	if (!f.dice) return f;
	const [a, d] = f.seats;
	const df = factionAt(pub, d);
	const dice = diceFor(f.dice, df);
	const notes: Pair<string[]> = [[], []];
	const hits = f.rolled.map((n, k) => {
		if (used.armour[1 - k]) {
			notes[k].push('Bark Armour stops the die');
			return 0;
		}
		if (n < dice[k])
			notes[k].push(
				n
					? `Only ${n} can hit`
					: isWanderer(factionAt(pub, f.seats[k]))
						? 'No sword to hit with'
						: 'No warriors to hit with'
			);
		return n;
	}) as Pair<number>;
	const extra = (k: 0 | 1, why: string) => {
		hits[k]++;
		notes[k].push(`+1 ${why}`);
	};
	if (marshal(pub, a)) extra(0, 'the Marshal');
	if (used.quarter) extra(0, 'No Quarter');
	const bare = isWanderer(df) ? swords(pub, df) === 0 : warriorsOf(g, df) === 0;
	if (bare) extra(0, isWanderer(df) ? 'no sword' : 'no defenders');
	if (df === 'corvid' && g.tokens.includes('plot') && !g.plot) extra(1, 'hidden plot');
	if (used.tunnellers) extra(1, 'Tunnellers');
	return { ...f, hits, notes };
}

/** A battle already under way, from the view that has it. */
export function resumed(pub: PublicView): Fight | null {
	const b = pub.battle;
	const g = b && pub.glades[b.glade];
	if (!b || !g) return null;
	let f = openFight(
		{ type: 'battle', glade: b.glade, attacker: b.attacker, defender: b.defender },
		pub,
		b
	);
	if (b.stage === 'ambushed') return { ...f, ambush: 'hits', hits: [0, 2] };
	if (!b.dice) return f;
	const ex = b.extra[0] - marshal(pub, b.attacker);
	const plot = factionAt(pub, b.defender) === 'corvid' && g.tokens.includes('plot') && !g.plot;
	f = countHits({ ...f, dice: b.dice, rolled: b.rolled }, pub, g, {
		quarter: ex > 0,
		tunnellers: b.extra[1] > Number(plot),
		armour: b.armour
	});
	return b.hits[0] + b.hits[1] > 0 ? { ...f, hits: b.hits } : f;
}

/** The sheet of a battle still waiting on someone, between stories; null once its hits are dealt. */
export function liveSheet(pub: PublicView): Sheet | null {
	const b = pub.battle;
	const f = resumed(pub);
	if (!b || !f || (b.stage === 'losses' && b.hits[0] + b.hits[1] === 0)) return null;
	const stage = f.dice ? 'dice' : f.ambush ? 'ambush' : 'meet';
	return sheetOf(f, stage, pub, pub.glades[f.glade]);
}

/** The sheet at one moment. `g`: the glade as the moment found it. */
export function sheetOf(
	f: Fight,
	stage: SheetStage,
	pub: PublicView,
	g: GladeView,
	lost: Losses | null = null
): Sheet {
	const dice = f.dice && diceFor(f.dice, factionAt(pub, f.seats[1]));
	const side = (k: 0 | 1): Side => {
		const l = lost?.[k] ?? null;
		const words = l && lostWords(l.removed, l.damaged);
		return {
			seat: f.seats[k],
			faction: factionAt(pub, f.seats[k]),
			units: unitsOf(f, k, pub, g, l),
			die: dice?.[k] ?? null,
			got: dice && dice[0] !== dice[1] ? (dice[k] > dice[1 - k] ? 'higher' : 'lower') : null,
			hits: f.dice || (f.ambush === 'hits' && k === 1) ? (f.hits?.[k] ?? null) : null,
			notes:
				f.ambush === 'hits' && !f.dice
					? k === 1
						? ['Ambush: 2 hits at once']
						: []
					: f.ambush === 'foiled' && !f.dice
						? [k === 1 ? 'Ambush foiled' : 'Foiled the ambush']
						: f.notes[k],
			loss: l ? (words ? (l.removed.length ? `Loses ${words}` : words) : 'Loses nothing') : null
		};
	};
	return { kind: 'battle', glade: f.glade, stage, sides: [side(0), side(1)] };
}

/** "The attacker takes the higher die": said under the roll. */
export function rollWords(f: Fight, pub: PublicView): string {
	const [x, y] = f.dice!;
	const rolled = `Rolled ${Math.max(x, y)} and ${Math.min(x, y)}`;
	if (x === y) return rolled;
	return factionAt(pub, f.seats[1]) === 'alliance'
		? `${rolled}. The ${FACTION_SHORT.alliance} defends, so it takes the higher`
		: `${rolled}. The attacker takes the higher`;
}
