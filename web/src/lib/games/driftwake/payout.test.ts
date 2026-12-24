import { describe, expect, test } from 'bun:test';
import views from '#lib/design/driftwake-views.json' with { type: 'json' };
import { heldBy, type Part, type Story } from '#lib/design/motion/story.js';
import type { Event, PublicView } from '#lib/engine/driftwake.js';
import { KINDS, closing, countedView, counts, type CountScene } from './closing.js';
import { storyFor } from './story.js';
import { heldView } from './told.js';

type Key = keyof typeof views;
const view = (k: Key) => structuredClone(views[k].public) as unknown as PublicView;
const names = ['You', 'Ada', 'Basil', 'Cleo'];
const t = { me: 0, who: (s: number) => names[s] };
const kinds = <K extends Part['kind']>(parts: Part[], kind: K) =>
	parts.filter((p): p is Extract<Part, { kind: K }> => p.kind === kind);

const DONE: Event = { type: 'done', contract: 1, success: true };
const PAID: Event[] = [
	{ type: 'paid', seat: 0, prestige: 2, credits: 3 },
	{ type: 'paid', seat: 1, prestige: 0, credits: 1 },
	{ type: 'paid', seat: 2, prestige: 0, credits: 1 },
	{ type: 'paid', seat: 3, prestige: 0, credits: 0 }
];
const HITS: Event[] = [
	{ type: 'hazard', seat: 0, lost: 1 },
	{ type: 'hazard', seat: 2, lost: 2 }
];

/** A contract that ends with `events`; the crate goes to Cleo. */
function ended(events: Event[]) {
	const was = view('execute');
	was.players.forEach((p) => (p.prestige = 3));
	was.run!.shares = was.run!.shares.map((s) => ({ ...s, bonus: s.seat === 3 ? 1 : 0 }));
	const now = structuredClone(was);
	now.events = [...was.events, ...events];
	now.seq = was.seq + events.length;
	now.run = null;
	for (const e of events) {
		if (e.type === 'paid') {
			now.players[e.seat].prestige += e.prestige;
			now.players[e.seat].credits += e.credits;
		} else if (e.type === 'hazard') now.players[e.seat].prestige -= e.lost;
	}
	return { was, now, story: storyFor(was, now, t)! };
}
/** The table once steps up to `n` have shown what they reveal. */
function after({ now, story }: { now: PublicView; story: Story }, n: number) {
	const held = heldBy(story.steps);
	for (const s of story.steps.slice(0, n))
		for (const r of kinds(s.parts, 'reveal')) for (const k of r.keys) held.delete(k);
	return heldView(now, held);
}

describe('a contract that ends', () => {
	test('its result is said first, then everyone is paid at once, then the hazard', () => {
		const { story } = ended([DONE, ...PAID, ...HITS]);
		expect(story.steps).toHaveLength(3);
		expect(story.aside).toBe(false);
		const [result, pay, hit] = story.steps;
		expect(result.title).toEndWith('succeeded');
		expect(result.focus).toContain('[data-mission]');
		expect(kinds(result.parts, 'fly')).toEqual([]);
		expect(new Set(kinds(pay.parts, 'fly').map((f) => f.seat))).toEqual(new Set([0, 1, 2, 3]));
		expect(new Set(kinds(hit.parts, 'fly').map((f) => f.seat))).toEqual(new Set([0, 2]));
		// everyone paid is lit: the step's seat and its anchors
		for (const s of [0, 1, 2, 3])
			expect([`[data-mat-seat="${pay.seat}"]`, ...pay.focus]).toContain(`[data-mat-seat="${s}"]`);
	});

	test('the bar says who got what, yours first and the same amounts together', () => {
		const [, pay, hit] = ended([DONE, ...PAID, ...HITS]).story.steps;
		expect(pay.title).toBe('Everyone is paid');
		expect(pay.sub).toBe(
			'You: 2 Prestige and 3 Credits. Ada and Basil: 1 Credit each. Cleo: 1 bonus card.'
		);
		expect(hit.title).toBe('Hazard hits 2 players');
		expect(hit.sub).toBe('You: −1 Prestige. Basil: −2 Prestige.');
	});

	test('the receipts come to what each player got and lost', () => {
		const e = ended([DONE, ...PAID, ...HITS]);
		for (const s of [0, 1, 2]) {
			const last = kinds(
				e.story.steps.flatMap((x) => x.parts),
				'receipt'
			).findLast((r) => r.seat === s)!;
			const sum = (names: string[]) =>
				last.items.filter((i) => names.includes(i.name)).reduce((n, i) => n + i.n, 0);
			expect(sum(['Prestige', 'Lost'])).toBe(e.now.players[s].prestige - e.was.players[s].prestige);
			expect(sum(['Credits'])).toBe(e.now.players[s].credits - e.was.players[s].credits);
		}
	});

	test('the cards show each step as it lands, and the contract stays to the end', () => {
		const e = ended([DONE, ...PAID, ...HITS]);
		const prestige = (n: number) => after(e, n).players.map((p) => p.prestige);
		expect(prestige(0)).toEqual([3, 3, 3, 3]);
		expect(prestige(1)).toEqual([3, 3, 3, 3]);
		expect(after(e, 1).players.map((p) => p.credits)).toEqual(e.was.players.map((p) => p.credits));
		expect(prestige(2)).toEqual([5, 3, 3, 3]);
		expect(prestige(3)).toEqual([4, 3, 1, 3]);
		expect(after(e, 2).run).toEqual(e.was.run);
		expect(after(e, 3)).toEqual(e.now);
	});

	test('a contract that fails pays nothing, and hazard still costs', () => {
		const lost = ended([{ ...DONE, success: false } as Event, ...HITS]);
		expect(lost.story.steps.map((s) => s.title.split(' ').at(-1))).toEqual(['failed', 'players']);
		expect(after(lost, 2)).toEqual(lost.now);
		const quiet = ended([{ ...DONE, success: false } as Event]);
		expect(quiet.story.steps).toHaveLength(1);
		expect(after(quiet, 1)).toEqual(quiet.now);
	});

	test('it is quick, however much is paid', () => {
		const all: Event[] = PAID.map((e) => ({ ...e, prestige: 3, credits: 5 }) as Event);
		const { story } = ended([DONE, ...all, ...HITS]);
		expect(ended([DONE, ...PAID]).story.steps.reduce((n, s) => n + s.ms, 0)).toBeLessThan(6500);
		expect(story.steps.reduce((n, s) => n + s.ms, 0)).toBeLessThan(11000);
	});
});

describe('the final count', () => {
	const scenes = (now: PublicView) =>
		closing(now, t).flatMap((s) => kinds(s.parts, 'board').map((b) => b.data as CountScene));

	test('kind by kind, everyone at once, to what the cards say', () => {
		for (const k of ['over', 'duelOver'] as const) {
			const now = view(k);
			const steps = closing(now, t);
			expect(steps.slice(1, -1).map((s) => s.title)).toEqual(KINDS.map((x) => x.title));
			expect(scenes(now).at(-1)!.totals).toEqual(now.players.map((p) => p.prestige));
			expect(steps.reduce((n, s) => n + s.ms, 0)).toBeLessThanOrEqual(8200);
			for (const s of steps) expect(s.title.length).toBeLessThanOrEqual(34);
		}
	});

	test('nothing is counted before it is named, and every tag says what for', () => {
		const now = view('over');
		const [, contracts] = closing(now, t);
		const [before, then] = kinds(contracts.parts, 'board').map((b) => b.data as CountScene);
		expect(before.totals).toEqual([0, 0, 0, 0]);
		expect(then.totals).toEqual(now.tally!.from.map((f) => f.contracts));
		const tags = kinds(contracts.parts, 'tag');
		expect(tags).toHaveLength(4);
		expect(tags.map((x) => x.why)).toEqual(Array(4).fill('contracts'));
		const phone = closing(now, { ...t, small: true }).flatMap((s) => kinds(s.parts, 'tag'));
		expect(phone).toEqual([]);
		expect(countedView(now, before).players.map((p) => p.prestige)).toEqual([0, 0, 0, 0]);
	});

	test('it follows what ended the game, once', () => {
		const now = view('over');
		const was = { ...view('over'), outcome: null, tally: null };
		const story = storyFor(was, now, t)!;
		expect(story).toMatchObject({ aside: false, own: false });
		expect(story.steps.at(-1)!.title).toBe('Cleo wins with 13 Prestige');
		expect(story.summary).toBe('Cleo wins with 13 Prestige. The most Prestige wins.');
		expect(storyFor(now, { ...now, seq: now.seq }, t)).toBeNull();
	});

	test('a solo score and a forfeit are not a count, nor a tally that does not add up', () => {
		expect(closing(view('soloOver'), t)).toEqual([]);
		expect(counts({ ...view('over'), revoked: 1 })).toBe(false);
		const off = view('over');
		off.players[0].prestige += 1;
		expect(counts(off)).toBe(false);
	});
});
