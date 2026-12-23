import { describe, expect, test } from 'bun:test';
import views from '#lib/design/driftwake-views.json' with { type: 'json' };
import type { Event, PublicView } from '#lib/engine/driftwake.js';
import type { Part, Story } from '#lib/design/motion/story.js';
import { storyFor } from './story.js';
import { KEY, heldView } from './told.js';

type Key = keyof typeof views;
const view = (k: Key) => structuredClone(views[k].public) as unknown as PublicView;
const t = { me: 0, who: (s: number) => (s === 0 ? 'You' : `Seat ${s}`) };

/** The table before `events`, and after them. */
function told(
	k: Key,
	events: Event[],
	change: (now: PublicView, was: PublicView) => void = () => {}
) {
	const was = view(k);
	const now = view(k);
	now.events = [...was.events, ...events];
	now.seq = was.seq + events.length;
	now.logged = now.seq;
	change(now, was);
	return { was, now, story: storyFor(was, now, t) };
}
const parts = <K extends Part['kind']>(s: Story | null, kind: K) =>
	(s?.steps ?? [])
		.flatMap((x) => x.parts)
		.filter((p): p is Extract<Part, { kind: K }> => p.kind === kind);
/** What the whole story holds back while it plays. */
const holds = (s: Story | null) =>
	new Map((s?.steps ?? []).flatMap((x) => Object.entries(x.hold ?? {})));

describe('what a Driftwake table tells', () => {
	test('nothing new is no story', () => {
		expect(storyFor(null, view('execute'), t)).toBeNull();
		expect(told('execute', []).story).toBeNull();
	});

	test('the hazard dice are one throw, by everyone who carries some', () => {
		const { story } = told('execute', [
			{ type: 'rolled', seat: 0, dice: [1] },
			{ type: 'rolled', seat: 1, dice: [2, 0] },
			{ type: 'rolled', seat: 2, dice: [] }
		]);
		expect(story!.steps).toHaveLength(1);
		expect(story!.steps[0].focus).toContain('[data-region="board"]');
		const [b] = parts(story, 'board');
		expect(b.data).toMatchObject({ kind: 'roll', rolls: [{ seat: 0 }, { seat: 1 }] });
	});

	test('the dice are not in the lanes until they are thrown', () => {
		const { now, story } = told('execute', [{ type: 'rolled', seat: 0, dice: [1, 2] }]);
		expect(now.run!.work.some((w) => w.dice.length)).toBe(true);
		const seen = heldView(now, holds(story));
		expect(seen.run!.work.every((w) => !w.dice.length && !w.hazard)).toBe(true);
	});

	test('a card played flies to its lane, fills what it is for, and is yours at once', () => {
		const face = 1;
		const { now, story } = told(
			'execute',
			[{ type: 'played', seat: 0, face, kind: 'thruster' }],
			(n) => {
				n.players[0].play = [...n.players[0].play, { card: 999, face }];
				n.run!.left = [...n.run!.left] as [number, number, number, number, number];
				n.run!.left[1] -= 1;
			}
		);
		expect(story).toMatchObject({ aside: true, own: true });
		expect(parts(story, 'fly')[0].to.at(-1)).toBe('[data-mat-seat="0"]');
		expect(parts(story, 'ring').some((r) => r.anchors.includes('[data-need="thruster"]'))).toBe(
			true
		);
		const seen = heldView(now, holds(story));
		expect(seen.players[0].play.some((c) => c.card === 999)).toBe(false);
		expect(seen.run!.left[1]).toBe(now.run!.left[1] + 1);
	});

	test('pay: the result, then each player in turn, you last, with a receipt each', () => {
		const { was, now, story } = told(
			'execute',
			[
				{ type: 'done', contract: 1, success: true },
				{ type: 'paid', seat: 0, prestige: 2, credits: 3 },
				{ type: 'paid', seat: 1, prestige: 0, credits: 1 },
				{ type: 'hazard', seat: 0, lost: 1 }
			],
			(n) => {
				n.run = null;
				n.players.forEach((p) => (p.play = []));
				n.players[0].prestige += 1;
				n.players[0].credits += 3;
				n.players[1].credits += 1;
			}
		);
		expect(story!.steps.map((s) => s.seat)).toEqual([null, 1, 0]);
		expect(story!.aside).toBe(false);
		const mine = parts(story, 'receipt').filter((r) => r.seat === 0);
		expect(mine.at(-1)!.items.map((i) => i.n)).toEqual([2, 3, -1]);
		// the contract, its cards and the old totals stay until told
		const seen = heldView(now, holds(story));
		expect(seen.run).toEqual(was.run);
		expect(seen.players[0].play).toEqual(was.players[0].play);
		expect(seen.players[0].prestige).toBe(was.players[0].prestige);
		expect(seen.players[1].credits).toBe(was.players[1].credits);
	});

	test('everything held back is let go by the end', () => {
		const { story } = told('execute', [
			{ type: 'done', contract: 1, success: false },
			{ type: 'hazard', seat: 2, lost: 0 }
		]);
		const free = new Set(parts(story, 'reveal').flatMap((r) => r.keys));
		for (const k of holds(story).keys()) expect(free.has(k)).toBe(true);
	});

	test('a part bought and installed is one step, from the Armory to the ship', () => {
		const { was, now, story } = told(
			'buying',
			[
				{ type: 'bought', seat: 1, shipPart: view('buying').armory[2]!, crew: null },
				{ type: 'installed', seat: 1, shipPart: view('buying').armory[2]! }
			],
			(n, w) => {
				n.players[1].shipParts = [...n.players[1].shipParts, w.armory[2]!];
				n.armory = w.armory.with(2, null);
			}
		);
		expect(story!.steps).toHaveLength(1);
		expect(parts(story, 'fly')[0].from[0]).toBe('[data-armory="2"]');
		const seen = heldView(now, holds(story));
		expect(seen.armory).toEqual(was.armory);
		expect(seen.players[1].shipParts).toEqual(was.players[1].shipParts);
	});

	test('an objective claimed gets the table to itself', () => {
		const { now, story } = told('objectives', [{ type: 'claimed', seat: 2, objective: 1 }], (n) => {
			n.players[2].claimed = [1];
			n.players[2].prestige += 1;
		});
		expect(parts(story, 'board')[0].data).toEqual({ kind: 'claim', seat: 2, objective: 1 });
		expect(story!.aside).toBe(false);
		expect(heldView(now, holds(story)).players[2].claimed).toEqual([]);
		expect(holds(story).has(KEY.goal(2))).toBe(true);
	});

	test('talk over terms never stops the table', () => {
		const { story } = told('negotiate', [{ type: 'accepted', seat: 2, id: 1 }]);
		expect(story).toMatchObject({ aside: true, own: false });
	});
});
