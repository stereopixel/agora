import { describe, expect, test } from 'bun:test';
import views from '#lib/design/taproom-views.json';
import type { Part, Step } from '#lib/design/motion/story.js';
import type { PublicView } from '#lib/engine/taproom.js';
import { heldTable, settling, storyFor } from './story.js';

const view = (k: keyof typeof views) =>
	structuredClone((views[k] as unknown as { public: PublicView }).public);
const t = { me: 0, who: (s: number) => ['You', 'Ada', 'Basil', 'Cleo'][s], root: '/art' };
const cues = (s: Step) => s.parts.flatMap((p: Part) => (p.kind === 'cue' ? p.cues : []));
const flights = (s: Step) => s.parts.filter((p) => p.kind === 'fly');

describe('storyFor', () => {
	test('nothing to tell: the first view, going back, no change, a draw half turned up', () => {
		const v = view('serve');
		expect(storyFor(null, v, t)).toBeNull();
		expect(storyFor({ ...v, turn: 8 }, v, t)).toBeNull();
		expect(storyFor(v, view('serve'), t)).toBeNull();
		const half = view('draw');
		half.players[1].draw = 'drawing';
		expect(settling(half)).toBe(true);
		expect(storyFor(view('waiting'), { ...half, turn: 6 }, t)).toBeNull();
	});

	test('a guest pays: a coin each from their table, each a note higher; yours is an aside', () => {
		const was = view('serve');
		const now = view('serve');
		const d = now.players[0].dice.find((x) => x.at?.type === 'table')!;
		now.players[0].dice = now.players[0].dice.filter((x) => x.id !== d.id);
		now.players[0].thalers += 3;
		const s = storyFor(was, now, t)!;
		expect(s.own).toBe(true);
		expect(s.aside).toBe(true);
		expect(s.steps).toHaveLength(1);
		expect(s.steps[0].title).toMatch(/pays 3 Thalers$/);
		expect(flights(s.steps[0])).toHaveLength(3);
		const tags = s.steps[0].parts.filter((p) => p.kind === 'tag');
		expect(tags).toMatchObject([{ text: '+3', why: 'guest' }]);
		const rates = cues(s.steps[0]).map((c) => c.rate!);
		expect(rates).toEqual([...rates].sort((a, b) => a - b));
		expect(rates[2]).toBeGreaterThan(rates[0]);
	});

	test('another player serving is a scene, and theirs is quieter', () => {
		const was = view('waiting');
		const now = view('waiting');
		const p = now.players[1];
		const d = p.dice.find((x) => x.at?.type === 'table')!;
		p.dice = p.dice.filter((x) => x.id !== d.id);
		p.thalers += 2;
		const s = storyFor(was, now, t)!;
		expect(s.aside).toBe(false);
		expect(s.steps[0].title).toBe('Ada: 2 Thalers');
		expect(cues(s.steps[0])[0].gain).toBeLessThan(1);
	});

	test('the Monastery: a step per space, and what it gave', () => {
		const was = view('serve');
		const now = view('serve');
		const [a, b] = [was.players[0], now.players[0]];
		a.monastery = 7;
		b.monastery = 9;
		b.counterGuests = a.counterGuests - 1;
		const [step] = storyFor(was, now, t)!.steps;
		expect(step.title).toBe('You move to 9 at the Monastery');
		expect(step.sub).toBe('It gives: A Noble.');
		expect(step.focus).toEqual(['[data-space="8"]', '[data-space="9"]']);
	});

	test('past the last space the track starts again', () => {
		const was = view('serve');
		const now = view('serve');
		was.players[0].monastery = 21;
		now.players[0].monastery = 1;
		now.players[0].counterGuests -= 1;
		expect(storyFor(was, now, t)!.steps[0].focus).toEqual(
			[22, 0, 1].map((x) => `[data-space="${x}"]`)
		);
	});

	test('what you buy flies to your deck, with its points', () => {
		const was = view('spend');
		const now = view('spend');
		now.players[0].bought[4] = true;
		now.players[0].worth.staff += 2;
		const [step] = storyFor(was, now, t)!.steps;
		expect(step.title).toBe('You buy a Brewer');
		const tag = step.parts.find((p) => p.kind === 'tag');
		expect(tag?.kind === 'tag' && tag.text).toBe('+2');
	});

	test('an improvement tells its Noble in one step, not two', () => {
		const was = view('spend');
		const now = view('spend');
		const i = was.players[0].upgraded.indexOf(false);
		now.players[0].upgraded[i] = true;
		now.players[0].worth.nobles += 10;
		const s = storyFor(was, now, t)!;
		expect(s.steps).toHaveLength(1);
		expect(s.steps[0].title).toMatch(/^You improve the/);
	});

	test('guests arrive: the others together first, then yours one by one, held until each lands', () => {
		const was = view('bonus');
		const now = { ...view('draw'), turn: 5 };
		const s = storyFor(was, now, t)!;
		expect(s.steps.map((x) => x.seat)).toEqual([1, 2, 0]);
		const mine = s.steps[2];
		const n = now.players[0].tables.filter(Boolean).length;
		expect(Object.keys(mine.hold!)).toHaveLength(n);
		const shown = mine.parts.flatMap((p) => (p.kind === 'reveal' ? p.keys : []));
		expect(shown[0]).toBe(heldTable(0, 0));
		expect(shown).toHaveLength(n);
	});

	test('guests are told once: rolling the dice tells only the dice', () => {
		const draw = { ...view('draw'), turn: 5 };
		const draft = { ...view('draw'), turn: 5, phase: 'draft' as const };
		const rolling = { ...draft, phase: 'roll' as const };
		expect(storyFor(draw, rolling, t)).toBeNull();
		for (const was of [draw, rolling])
			expect(storyFor(was, draft, t)!.steps.map((s) => s.title)).toEqual(['The dice are rolled']);
	});

	test('a new evening: what was lost, the Moon, then the guests', () => {
		const was = view('serve');
		was.serving = 2;
		was.players[2].thalers = 6;
		const now = { ...view('bonus'), turn: 8 };
		const s = storyFor(was, now, t)!;
		expect(s.steps[0].title).toMatch(/^Basil loses/);
		expect(s.steps[1].title).toBe('Evening 8');
	});

	test('steps have their own ids, so a replay draws the same', () => {
		const s = storyFor(view('bonus'), { ...view('draw'), turn: 5 }, t)!;
		expect(new Set(s.steps.map((x) => x.id)).size).toBe(s.steps.length);
	});
});
