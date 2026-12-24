/**
 * The table as it was before an event, worked back from the view after it. A story has only the view
 * its update ends with; with this each step shows the numbers as they were until its own thing lands
 * (docs/motion.md). Pure.
 */
import type { Event, Food, PlayerView, PublicView, Spot } from '#lib/engine/hedgerow.js';
import { bird, foodAt, rowOf } from './data.js';

/** What `before` changes is copied first; the rest is shared. */
const copy = (pub: PublicView): PublicView => ({
	...pub,
	tray: [...pub.tray],
	path: [...pub.path],
	discards: [...pub.discards],
	players: pub.players.map((p) => ({
		...p,
		food: [...p.food],
		rows: p.rows.map((r) => r.map((b) => ({ ...b, stored: [...b.stored] })))
	})) as PlayerView[],
	twitcher: pub.twitcher && { ...pub.twitcher, spotted: [...pub.twitcher.spotted] }
});

/** Takes back `n` cards from the discard pile. */
const unpile = (pub: PublicView, n: number) =>
	pub.discards.splice(Math.max(0, pub.discards.length - n), n);

/** `prev` is what happened just before: a card given up from the hand is the one then tucked. */
function undo(pub: PublicView, e: Event, prev?: Event) {
	const p = 'seat' in e ? pub.players[e.seat] : null!;
	const perch = (s: Spot) => p.rows[rowOf(s.habitat)][s.col];
	const eggs = (at: Spot, n: number) => {
		perch(at).eggs += n;
		p.points += n;
	};
	const food = (f: Food, n: number, on: Spot | null) => {
		if (!on) return void (p.food[foodAt(f)] -= n);
		perch(on).stored[foodAt(f)] -= n;
		p.points -= n;
	};
	switch (e.type) {
		case 'played':
			p.rows[rowOf(e.spot.habitat)].splice(e.spot.col, 1);
			p.points -= bird(e.bird).points;
			e.food.forEach((n, i) => (p.food[i] += n));
			e.eggs.forEach((s) => eggs(s, 1));
			p.hand++;
			return;
		case 'took':
			food(e.food, 1, e.spot);
			pub.tray.push(e.face);
			return;
		case 'gained':
			return food(e.food, e.count, e.spot);
		case 'laid':
			return e.spots.forEach((s) => eggs(s, -1));
		case 'drewPath':
			p.hand--;
			pub.path[e.slot] = e.bird;
			return;
		case 'drewDeck':
			p.hand -= e.count;
			pub.deck += e.count;
			return;
		case 'gave':
			if (e.paid.type === 'card') {
				p.hand++;
				if (e.bird !== null) unpile(pub, 1);
			} else if (e.paid.type === 'food') p.food[foodAt(e.paid.of)]++;
			else eggs(e.paid.of, 1);
			return;
		case 'tucked':
			perch(e.spot).tucked -= e.count;
			p.points -= e.count;
			if (!(prev?.type === 'gave' && prev.paid.type === 'card')) pub.deck += e.count;
			return;
		case 'hunted':
			pub.deck++;
			if (e.caught) {
				perch(e.spot).tucked--;
				p.points--;
			} else unpile(pub, 1);
			return;
		case 'searched':
			if (e.found) food(e.food, 1, e.spot);
			return;
		case 'chose':
			p.hand--;
			return;
		case 'dropped':
			p.hand += e.birds.length;
			unpile(pub, e.birds.length);
			return;
		case 'moved':
			p.rows[rowOf(e.from.habitat)].push(...p.rows[rowOf(e.to.habitat)].splice(e.to.col, 1));
			return;
		case 'refilled':
			for (const s of e.slots) pub.path[s] = null;
			pub.deck += e.slots.length;
			return;
		case 'round':
			if (!e.round) return;
			pub.round = e.round;
			for (const x of pub.players) x.left = 0;
			return;
		case 'surveyed':
			pub.surveys = pub.surveys.map((s, i) => (i === e.round ? { ...s, points: null } : s));
			pub.players.forEach((x, s) => (x.points -= e.points[s]));
			if (pub.twitcher) pub.twitcher.points -= e.points[pub.players.length] ?? 0;
			return;
		case 'twitcherLaid':
			if (pub.twitcher) {
				pub.twitcher.eggs -= e.count;
				pub.twitcher.points -= e.count;
			}
			return;
		case 'twitcherDrew':
			if (pub.twitcher) pub.twitcher.unseen--;
			pub.deck++;
			return;
		case 'twitcherSpotted':
			pub.twitcher?.spotted.pop();
			pub.path[e.slot] = e.bird;
			return;
		default:
			return;
	}
}

/** The view before `events`, from the view after them; `prev` is what came just before those. */
export function before(after: PublicView, events: readonly Event[], prev?: Event): PublicView {
	const pub = copy(after);
	for (let i = events.length - 1; i >= 0; i--) undo(pub, events[i], events[i - 1] ?? prev);
	return pub;
}

/** What of an event is still to come once `landed` of its things have: how the table stands as they
 * land one after the other. */
export function rest(e: Event, landed: number): Event {
	switch (e.type) {
		case 'gained':
		case 'drewDeck':
		case 'tucked':
		case 'twitcherLaid':
			return { ...e, count: Math.max(0, e.count - landed) };
		case 'laid':
			return { ...e, spots: e.spots.slice(landed) };
		default:
			return e;
	}
}
