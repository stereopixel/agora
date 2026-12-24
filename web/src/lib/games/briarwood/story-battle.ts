/**
 * A battle's steps (`story.ts`): who attacks whom; an ambush; the dice and the hits they come to;
 * what each side loses, the pieces leaving the glade as it is said; then each side's points and
 * what they were for. The first four share one sheet beside the glade (`battle.ts`). An update may
 * hold any part of a battle: it picks up where the last one stopped. Pure.
 */
import type { Part, Step } from '#lib/design/motion/story.js';
import type { Event, PublicView } from '#lib/engine/briarwood.js';
import {
	NOTHING_USED,
	countHits,
	openFight,
	resumed,
	rollWords,
	sheetOf,
	usedIn,
	type Fight,
	type SheetStage
} from './battle.js';
import { lossesOf, lostWords, type Losses } from './battle-sides.js';
import { count, doing, obj, type Teller } from './captions.js';
import { WARRIOR_FACTIONS } from './data.js';
import type { Past } from './held.js';
import { pieceArt } from './board/px.js';
import { ART } from './px.js';
import { warriorPic } from './symbols.js';
import { forWhat, whyOf } from './why.js';

/** Ms at normal pace: a battle with losses and points takes about 7.3 s. */
const MS = { meet: 1500, ambush: 1700, dice: 2500, count: 1700, loss: 1900, points: 1500 };
/** A turn's second battle between others goes quicker, and those after it quicker still. */
const AGAIN = [1, 0.75, 0.55];
/** At most this many pieces are seen flying home. */
const FLOCK = 4;
/** As much of a caption as a phone's bar holds. */
const CAPTION = 34;

/** What `story.ts` lends its battles. */
export interface Telling {
	was: PublicView;
	now: PublicView;
	events: Event[];
	past: Past;
	t: Teller;
	step: (id: string, seat: number | null, title: string, sub?: string) => Step;
	reveal: (x: Step, i: number, at: number) => void;
	/** Lands event `i`'s points at `at`, on the card, the tag and in the ear together. */
	score: (x: Step, is: number[], at: number) => void;
	sound: (x: Step, at: number, e: Event) => void;
	fall: (x: Step, at: number) => void;
	gladeAt: (g: number) => string;
	matAt: (seat: number) => string;
}
export const SHEET = '[data-battle-sheet]';

export class Battles {
	fight: Fight | null;
	/** Nothing has come between its events: what falls in its glade falls in it. */
	#open: boolean;
	/** The event that began it, when it is among these. */
	#began: Event | null = null;
	readonly #k: Telling;

	constructor(k: Telling) {
		this.#k = k;
		this.fight = resumed(k.was);
		// once its hits are dealt only what they set off is left (mending, an outcry)
		const b = k.was.battle;
		this.#open = !!b && !(b.stage === 'losses' && b.hits[0] + b.hits[1] === 0);
	}

	/** A card used after the roll changes the hits, with no event of its own to say so. */
	start() {
		const { was, now, events } = this.#k;
		if (!this.fight || was.battle?.stage !== 'effects') return;
		const used = usedIn(was, now, this.fight, events);
		const g = was.glades[this.fight.glade];
		const had = this.fight.notes.flat().join();
		let next = countHits(this.fight, was, g, used);
		// No Quarter pays a defender who scores nothing (dominance) without a word: the losses tell
		if (!used.quarter && fallen(events, next, now)[1] > next.hits![0])
			next = countHits(this.fight, was, g, { ...used, quarter: true });
		this.fight = this.#final(next);
		if (this.fight.notes.flat().join() === had) return;
		const x = this.#sheet('dice', 'dice', 0, this.#hitsTitle(), this.fight.notes.flat().join('. '));
		x.ms = this.#ms('count');
		this.#close(x);
	}

	/** Tells event `i` and those that belong with it; the number told (0: not a battle's). */
	tell(i: number): number {
		const e = this.#k.events[i];
		const { now, t } = this.#k;
		switch (e.type) {
			case 'battle': {
				this.#began = e;
				this.fight = openFight(e, this.#k.was, now.battle);
				this.#open = true;
				// others' third battle and on: the dice's own sheet says who fights
				const next = this.#k.events[i + 1];
				if (this.#again() > 1 && next?.type === 'rolled') return 1;
				const x = this.#sheet(
					'battle',
					'meet',
					i,
					`${doing(t, e.attacker, 'attack')} ${obj(t, e.defender)}`,
					`In glade ${e.glade + 1}`
				);
				x.parts.push({
					at: 60,
					kind: 'ring',
					anchors: [this.#k.gladeAt(e.glade)],
					seat: e.attacker
				});
				x.ms = this.#ms('meet');
				this.#k.sound(x, 60, e);
				this.#close(x);
				return 1;
			}
			case 'ambushed': {
				if (!this.fight) return 0;
				this.fight = {
					...this.fight,
					ambush: e.foiled ? 'foiled' : 'hits',
					hits: e.foiled ? null : [0, 2]
				};
				this.#open = true;
				const x = this.#sheet(
					'ambush',
					'ambush',
					i,
					e.foiled ? 'Ambush foiled' : `${doing(t, e.seat, 'spring')} an ambush!`,
					e.foiled ? 'Answered with an ambush card' : 'Two hits before the dice'
				);
				x.ms = this.#ms('ambush');
				this.#k.sound(x, 60, e);
				this.#close(x);
				return 1;
			}
			case 'rolled': {
				if (!this.fight) return 0;
				const g = this.#k.past.found[i][this.fight.glade];
				this.fight = this.#final(
					countHits(
						{ ...this.fight, dice: e.dice, rolled: [e.attacker, e.defender] },
						this.#k.was,
						g,
						NOTHING_USED
					)
				);
				this.#open = true;
				const quiet = !this.fight.hits![0] && !this.fight.hits![1];
				const x = this.#sheet('rolled', 'dice', i, this.#hitsTitle(), rollWords(this.fight, now));
				x.ms = quiet ? this.#ms('ambush') : this.#ms('dice');
				this.#k.sound(x, 60, e);
				this.#close(x);
				return 1;
			}
			case 'removed':
			case 'damaged':
			case 'scored':
				return this.#open ? this.#dealt(i) : 0;
			default:
				if (e.type !== 'enlisted') this.#open = false;
				return 0;
		}
	}

	/** Everything that falls together, then the points for it, a player at a time. */
	#dealt(i: number): number {
		const { events, now, t } = this.#k;
		const f = this.fight!;
		const mine = (e: Event) =>
			e.type === 'damaged' || e.type === 'scored' || (e.type === 'removed' && e.glade === f.glade);
		let n = 0;
		while (events[i + n] && mine(events[i + n])) n++;
		if (!n) return 0;
		const run = events.slice(i, i + n);
		const lost = lossesOf(run, f, now);
		const fell = lost.map((l) => l.removed.length > 0 || l.damaged > 0);
		if (fell[0] || fell[1]) this.#loss(i, run, lost, fell as [boolean, boolean]);

		const by = new Map<number, number[]>();
		run.forEach((e, k) => {
			if (e.type === 'scored') by.set(e.seat, [...(by.get(e.seat) ?? []), i + k]);
		});
		// the lowest total first
		const order = [...by].sort((a, b) => now.players[a[0]].score - now.players[b[0]].score);
		for (const [seat, is] of order) {
			const sum = is.reduce((a, k) => a + (events[k] as { points: number }).points, 0);
			const whys = [...new Set(is.map((k) => whyOf(events, k, this.#k.was, now).why))];
			const x = this.#k.step(
				'points',
				seat,
				`${doing(t, seat, sum < 0 ? 'lose' : 'score')} ${count(Math.abs(sum), 'point')}`,
				forWhat(
					whys.filter((w) => w !== undefined),
					seat === t.me
				)
			);
			x.focus.push(this.#k.gladeAt(f.glade));
			this.#k.score(x, is, 250);
			x.ms = Math.max(x.ms, this.#ms('points'));
		}
		return n;
	}

	#loss(i: number, run: Event[], lost: Losses, fell: [boolean, boolean]) {
		const { t } = this.#k;
		const f = this.fight!;
		const items = (k: 0 | 1) => !lost[k].removed.length;
		const one = fell[0] ? 0 : 1;
		const words = ([0, 1] as const).map((k) => lostWords(lost[k].removed, lost[k].damaged));
		const lone = `${doing(t, f.seats[one], 'lose')} ${words[one]}`;
		const both = fell[0] && fell[1];
		const title = both
			? 'Both sides take losses'
			: items(one)
				? `${doing(t, f.seats[one], 'take')} the hits`
				: lone.length <= CAPTION
					? lone
					: `${doing(t, f.seats[one], 'lose')} pieces`;
		const who = (k: 0 | 1) => (f.seats[k] === t.me ? 'You' : t.name(f.seats[k]));
		const sub = both
			? `${who(0)}: ${words[0]}. ${who(1)}: ${words[1]}`
			: title === lone
				? `In glade ${f.glade + 1}`
				: words[one].charAt(0).toUpperCase() + words[one].slice(1);
		const x = this.#sheet('lost', 'loss', i, title, sub, lost);
		x.ms = this.#ms('loss');
		const at = 450;
		run.forEach((e, k) => e.type === 'removed' && this.#k.reveal(x, i + k, at));
		x.parts.push(...this.#home(run, at));
		this.#k.fall(x, at);
		this.#close(x);
	}

	/** The pieces that fell go back to their owners. */
	#home(run: Event[], at: number): Part[] {
		const { now, gladeAt, matAt } = this.#k;
		const fallen = run.flatMap((e) => {
			if (e.type !== 'removed') return [];
			const seat = now.players.findIndex((p) => p.faction === e.faction);
			if (seat < 0) return [];
			const pics = [
				...(e.warriors && WARRIOR_FACTIONS.includes(e.faction)
					? [warriorPic(e.faction, seat)]
					: []),
				...[...e.buildings, ...e.tokens].map((p) =>
					ART.href(pieceArt(p), p === 'timber' ? null : seat)
				)
			];
			return pics.map((img) => ({ seat, img }));
		});
		return fallen.slice(0, FLOCK).map(({ seat, img }, k) => ({
			at: at + k * 130,
			kind: 'fly',
			from: [gladeAt(this.fight!.glade)],
			to: [matAt(seat)],
			seat,
			img,
			bare: true
		}));
	}

	/** While the battle still waits on a choice, the engine's own count is in the view. */
	#final(f: Fight): Fight {
		const b = this.#k.now.battle;
		const known = b?.glade === f.glade && b.stage === 'losses' && b.hits[0] + b.hits[1] > 0;
		return known ? { ...f, hits: b.hits } : f;
	}

	#hitsTitle(): string {
		const { t } = this.#k;
		const [a, d] = this.fight!.hits!;
		if (!a && !d) return 'No hits';
		if (a === d) return `${count(a, 'hit')} each`;
		return `${count(a, 'hit')} for ${obj(t, this.fight!.seats[0])}, ${d} back`;
	}

	#sheet(
		id: string,
		stage: SheetStage,
		i: number,
		title: string,
		sub: string,
		lost: Losses | null = null
	): Step {
		const f = this.fight!;
		const { now, was, past, gladeAt, matAt } = this.#k;
		const x = this.#k.step(id, f.seats[0], title, sub);
		x.focus.push(gladeAt(f.glade), matAt(f.seats[1]), SHEET);
		const g = (past.found[i] ?? was.glades)[f.glade];
		// a Vagabond's swords are counted before this battle's damage
		const view = { ...now, vagabond: was.vagabond, vagabond2: was.vagabond2 };
		x.parts.push({ at: 0, kind: 'board', ms: 0, data: sheetOf(f, stage, view, g, lost) });
		return x;
	}

	/** The sheet stays until the next step has its own, so it never blinks between them. */
	#close(x: Step) {
		for (const p of x.parts) if (p.kind === 'board') p.ms = x.ms + 40;
	}

	/** Battles of the turn before this one, when it is between others. */
	#again(): number {
		const { now, t } = this.#k;
		if (this.fight!.seats.includes(t.me)) return 0;
		let fights = 0;
		for (const e of now.events) {
			if (e === this.#began) break;
			if (e.type === 'turn') fights = 0;
			else if (e.type === 'battle') fights++;
		}
		return this.#began ? fights : Math.max(0, fights - 1);
	}

	#ms(k: keyof typeof MS): number {
		return Math.round(MS[k] * AGAIN[Math.min(this.#again(), AGAIN.length - 1)]);
	}
}

/** How many pieces and items each side loses in the events before the next battle. */
function fallen(events: Event[], f: Fight, pub: PublicView): number[] {
	const end = events.findIndex((e) => e.type === 'battle');
	const run = (end < 0 ? events : events.slice(0, end)).filter(
		(e) => e.type === 'damaged' || (e.type === 'removed' && e.glade === f.glade)
	);
	return lossesOf(run, f, pub).map((l) =>
		l.removed.reduce((n, r) => n + r.warriors + r.buildings.length + r.tokens.length, l.damaged)
	);
}

/** Whether a story should still be looked for with no news: a card used in battle logs nothing. */
export const silentBattle = (was: PublicView, now: PublicView) =>
	was.battle?.stage === 'effects' && now.seq > was.seq;
