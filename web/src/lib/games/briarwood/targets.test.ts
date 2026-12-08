import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { Action, ActionOf, PrivateView, PublicView } from '#lib/engine/briarwood.js';
import { ofType } from './plan.js';
import { emptyPlan, forestsFor, targetsFor, tapGlade, type TargetContext } from './targets.js';

const all = views as unknown as Record<
	string,
	{ me: number; public: PublicView; private: PrivateView; legal: Action[] }
>;
const ctx = (key: string): TargetContext => {
	const v = all[key];
	const pub = v.public;
	return {
		pub,
		legal: v.legal,
		prompt: pub.prompts.find((p) => p.seat === v.me) ?? null,
		faction: pub.players[v.me].faction,
		birdCards: new Set(),
		me: v.me,
		plots: v.private.plots ?? []
	};
};
const withPlan = (c: TargetContext, plan: ReturnType<typeof emptyPlan>, g: number) => ({
	...plan,
	...tapGlade(c, plan, g)
});

describe('what a tap can use', () => {
	test('after picking a battle the other battles stay tappable', () => {
		const c = ctx('marquise');
		const offered = new Set(ofType(c.legal, 'battle').map((a) => a.glade));
		const plan = { ...emptyPlan(), mode: 'battle' as const };
		expect(targetsFor(c, plan)).toEqual(offered);
		const g = [...offered][0];
		const picked = withPlan(c, plan, g);
		expect((picked.draft as ActionOf<'battle'>).glade).toBe(g);
		expect(targetsFor(c, picked)).toEqual(offered);
	});

	test('a build can be moved to another glade with one tap', () => {
		const c = ctx('marquise');
		const builds = ofType(c.legal, 'build').filter((a) => a.works === 'mill');
		const [a, b] = [...new Set(builds.map((x) => x.glade))];
		const plan = { ...emptyPlan(), mode: 'build-mill' as const };
		const second = withPlan(c, withPlan(c, plan, a), b);
		expect((second.draft as ActionOf<'build'>).glade).toBe(b);
	});

	test('a march picks an origin, then a destination, then offers the second move', () => {
		const c = ctx('marquise');
		const plan = { ...emptyPlan(), mode: 'march' as const };
		const from = [...targetsFor(c, plan)][0];
		const started = withPlan(c, plan, from);
		expect(started.from).toBe(from);
		const to = [...targetsFor(c, started)][0];
		const moved = withPlan(c, started, to);
		expect((moved.draft as ActionOf<'march'>).moves).toHaveLength(1);
		expect(targetsFor(c, moved).size).toBeGreaterThan(0);
	});

	test('a drafted raid move can be sent somewhere else, or started over', () => {
		const c = ctx('raids');
		const steps = ofType(c.legal, 'raidMove').map((a) => a.step);
		const plan = { ...emptyPlan(), mode: 'raidMove' as const };
		const a = steps[0];
		const moved = withPlan(c, withPlan(c, plan, a.from), a.to);
		const targets = targetsFor(c, moved);
		expect(targets.has(a.to)).toBe(true);
		for (const s of steps.filter((s) => s.from === a.from)) {
			const re = withPlan(c, moved, s.to);
			expect((re.draft as ActionOf<'raidMove'>).step.to).toBe(s.to);
		}
	});

	test('a forest stays tappable after another is picked', () => {
		const c = ctx('forest');
		const plan = { ...emptyPlan(), mode: 'slink' as const };
		const forests = forestsFor(c, plan);
		const first = [...forests][0];
		const picked = {
			...plan,
			draft: ofType(c.legal, 'slink').find((a) => 'forest' in a.to && a.to.forest === first)!
		};
		expect(forestsFor(c, picked)).toEqual(forests);
	});
});
