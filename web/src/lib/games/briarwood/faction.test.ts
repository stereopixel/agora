import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { PublicView } from '#lib/engine/briarwood.js';
import { FACTION_NAME, RULES, WARRIORS } from './data.js';
import { guideFor, phaseOf, withBox } from './faction.js';

const all = Object.values(views as unknown as Record<string, { public: PublicView }>).map(
	(v) => v.public
);
const seats = all.flatMap((pub) =>
	pub.players.flatMap((p, seat) => (p.faction ? [{ pub, seat, f: p.faction }] : []))
);
const text = (x: unknown) => JSON.stringify(x);

describe('a seat’s faction board', () => {
	test('every seated faction is named, explained and has its three phases', () => {
		expect(new Set(seats.map((s) => s.f)).size).toBeGreaterThanOrEqual(6);
		for (const { pub, seat, f } of seats) {
			const g = guideFor(pub, seat)!;
			expect(g.name).toBe(FACTION_NAME[f]);
			expect(g.goal.length).toBeGreaterThan(20);
			expect(g.traits.length).toBeGreaterThanOrEqual(2);
			expect(g.phases.map((p) => p.id)).toEqual(['dawn', 'day', 'dusk']);
			for (const p of g.phases) expect(p.steps.length).toBeGreaterThan(0);
		}
	});

	test('marks the phase being played, only on that player’s board', () => {
		const { pub, seat } = seats.find((s) => s.pub.turn?.seat === s.seat)!;
		expect(guideFor(pub, seat)!.now).toBe(phaseOf(pub.turn!.stage));
		const other = pub.players.findIndex((p, s) => s !== seat && p.faction);
		expect(guideFor(pub, other)!.now).toBeNull();
		expect(phaseOf({ type: 'dawnFree' })).toBe('dawn');
		expect(phaseOf({ type: 'dayStart' })).toBe('day');
		expect(phaseOf({ type: 'dusk', step: 1 })).toBe('dusk');
	});

	test('says what Dusk gives right now', () => {
		const { pub, seat } = seats.find((s) => s.f === 'eyrie' && s.pub.eyrie!.eyries > 0)!;
		const dusk = text(guideFor(pub, seat)!.phases[2]);
		expect(dusk).toContain(`${RULES.eyriePoints[pub.eyrie!.eyries - 1]} point`);
	});

	test('lists every action of the Vagabond and the Marquise', () => {
		const actions = (f: string) => {
			const { pub, seat } = seats.find((s) => s.f === f)!;
			return guideFor(pub, seat)!
				.phases[1].steps.flatMap((s) => s.actions ?? [])
				.map((a) => a.name);
		};
		for (const a of ['Battle', 'March', 'Recruit', 'Build', 'Overtime'])
			expect(actions('marquise')).toContain(a);
		for (const a of ['Move', 'Battle', 'Explore', 'Aid', 'Quest', 'Strike', 'Repair', 'Craft'])
			expect(actions('vagabond')).toContain(a);
	});

	test('keeps to our own words', () => {
		for (const { pub, seat } of seats)
			expect(text(guideFor(pub, seat))).not.toMatch(
				/clearing|birdsong|daylight|evening|roost|decree|turmoil|sympathy|sawmill|recruiter/i
			);
	});
});

describe('a board read before its faction has set up', () => {
	test('is filled from the box', () => {
		const pub = structuredClone(all.find((p) => p.eyrie)!);
		const seat = pub.players.findIndex((p) => p.faction === 'eyrie');
		pub.eyrie = null;
		expect(guideFor(pub, seat)!.traits.length).toBeGreaterThanOrEqual(2);
		expect(withBox(pub, seat).eyrie!.warriors).toBe(WARRIORS.eyrie);
	});
});
