import { describe, expect, test } from 'bun:test';
import { Director, type Clock } from './director.svelte.js';
import { heldBy, othersFirst, seeded, type Step, type Story } from './story.js';

/** A clock a test moves by hand. */
function fakeClock() {
	let now = 0;
	const timers = new Map<number, { at: number; f: () => void }>();
	let id = 0;
	const clock: Clock = {
		set: (f, ms) => {
			timers.set(++id, { at: now + ms, f });
			return id;
		},
		clear: (t) => void timers.delete(t as number)
	};
	const advance = (ms: number) => {
		const end = now + ms;
		for (;;) {
			const next = [...timers.entries()]
				.filter(([, t]) => t.at <= end)
				.sort((a, b) => a[1].at - b[1].at)[0];
			if (!next) break;
			timers.delete(next[0]);
			now = next[1].at;
			next[1].f();
		}
		now = end;
	};
	return { clock, advance };
}

const step = (id: string, seat: number, o: Partial<Step> = {}): Step => ({
	id,
	seat,
	title: id,
	focus: [],
	parts: [],
	ms: 1000,
	...o
});
const story = (...steps: Step[]): Story => ({ steps, summary: 'All of it' });

function director(motion = true, speed = 1) {
	const c = fakeClock();
	const cues: string[] = [];
	const d = new Director({
		motion: () => motion,
		speed: () => speed,
		clock: c.clock,
		cue: (cs) => cues.push(...cs.map((x) => x.id))
	});
	return { d, ...c, cues };
}

describe("the player's own speed", () => {
	test('slow and fast stretch every step, and 2× still doubles it', () => {
		for (const [speed, ms] of [
			[0.5, 2000],
			[2, 500]
		]) {
			const { d, advance } = director(true, speed);
			d.play(story(step('a', 0), step('b', 1)));
			expect(d.pace).toBe(speed);
			advance(ms - 1);
			expect(d.step?.id).toBe('a');
			advance(1);
			expect(d.step?.id).toBe('b');
			d.toggleFast();
			expect(d.pace).toBe(speed * 2);
		}
	});
});

describe('story helpers', () => {
	test('the others after you go first, you last', () => {
		expect(othersFirst(4, 1)).toEqual([2, 3, 0, 1]);
		expect(othersFirst(3, 2)).toEqual([0, 1, 2]);
		// a spectator: seat order
		expect(othersFirst(3, -1)).toEqual([0, 1, 2]);
	});

	test('what a story holds back, the first step to hold a key winning', () => {
		const held = heldBy([
			step('a', 0, { hold: { 'lot:1': 'old' } }),
			step('b', 1, { hold: { 'lot:1': 'newer', 'lot:2': 'x' } })
		]);
		expect([...held]).toEqual([
			['lot:1', 'old'],
			['lot:2', 'x']
		]);
	});

	test('a seed gives the same numbers every time', () => {
		const a = seeded('build-2-1');
		const b = seeded('build-2-1');
		expect([a(), a(), a()]).toEqual([b(), b(), b()]);
	});
});

describe('Director', () => {
	test('plays one step at a time, each part at its time, and holds keys until revealed', () => {
		const { d, advance, cues } = director();
		d.play(
			story(
				step('one', 2, {
					hold: { 'lot:4': 'old' },
					parts: [
						{ at: 0, kind: 'cue', cues: [{ id: 'piece.place' }] },
						{ at: 300, kind: 'reveal', keys: ['lot:4'] },
						{ at: 300, kind: 'stamp', anchor: '[data-lot="4"]', seat: 2 }
					]
				}),
				step('two', 0, {
					parts: [{ at: 100, kind: 'tag', seat: 0, anchor: ['.score'], text: '+40k' }]
				})
			)
		);
		expect(d.playing).toBe(true);
		expect(d.step?.id).toBe('one');
		expect(d.held.get('lot:4')).toBe('old');
		expect(cues).toEqual(['piece.place']);
		advance(299);
		expect(d.held.has('lot:4')).toBe(true);
		advance(1);
		expect(d.held.has('lot:4')).toBe(false);
		expect(d.landed).toEqual(['lot:4']);
		expect(d.live.map((l) => l.part.kind)).toEqual(['stamp']);
		advance(700);
		expect(d.step?.id).toBe('two');
		expect(d.index).toBe(1);
		expect(d.total).toBe(2);
		advance(100);
		expect(d.tags[0].text).toBe('+40k');
		advance(900);
		expect(d.playing).toBe(false);
		expect(d.live).toEqual([]);
	});

	test('Skip shows the end state at once', () => {
		const { d } = director();
		d.play(story(step('one', 1, { hold: { 'lot:1': 'old' } }), step('two', 2)));
		d.skip();
		expect(d.playing).toBe(false);
		expect(d.held.size).toBe(0);
		expect(d.step).toBeNull();
	});

	test('2× halves every wait', () => {
		const { d, advance } = director();
		d.toggleFast();
		d.play(story(step('one', 1), step('two', 2)));
		advance(500);
		expect(d.step?.id).toBe('two');
	});

	test('a story that arrives mid-story waits its turn, and both play faster', () => {
		const { d, advance } = director();
		d.play(story(step('a1', 1), step('a2', 1)));
		d.play(story(step('b1', 2, { hold: { 'lot:9': 'old' } })));
		// the next story's keys are held from the moment it arrives
		expect(d.held.get('lot:9')).toBe('old');
		advance(1000);
		expect(d.step?.id).toBe('a2');
		expect(d.pace).toBe(2);
		advance(500);
		expect(d.step?.id).toBe('b1');
		expect(d.pace).toBe(1);
	});

	test('Replay plays the last story again', () => {
		const { d, advance } = director();
		d.play(story(step('one', 1, { hold: { 'lot:1': 'old' } })));
		advance(2000);
		expect(d.playing).toBe(false);
		d.replay();
		expect(d.step?.id).toBe('one');
		expect(d.held.get('lot:1')).toBe('old');
	});

	test('without motion nothing moves: the end state, and the story in a line', () => {
		const { d, advance } = director(false);
		d.play(story(step('one', 1, { hold: { 'lot:1': 'old' } })));
		expect(d.playing).toBe(false);
		expect(d.held.size).toBe(0);
		expect(d.note).toBe('All of it');
		advance(10_000);
		expect(d.note).toBeNull();
	});

	describe('the table shows what the story has reached', () => {
		test('a story shows its own update; the next waits its turn, then the latest shows', () => {
			const { d, advance } = director();
			const shown: unknown[] = [];
			d.play(story(step('a1', 1)), 'A');
			expect(d.scene).toBe('A');
			d.play(story(step('b1', 2)), 'B');
			// B arrived, but A is still being told
			expect(d.scene).toBe('A');
			d.whenShown(() => shown.push('chime'));
			expect(shown).toEqual([]);
			advance(1000);
			expect(d.step?.id).toBe('b1');
			expect(d.scene).toBe('B');
			expect(shown).toEqual([]);
			advance(1000);
			expect(d.playing).toBe(false);
			expect(d.scene).toBe(null);
			expect(shown).toEqual(['chime']);
		});

		test('a key no step reveals waits for the story’s end', () => {
			const { d, advance } = director();
			d.play(story(step('a', 1, { hold: { next: 1 } }), step('b', 1)));
			advance(1500);
			expect(d.held.has('next')).toBe(true);
			advance(1000);
			expect(d.playing).toBe(false);
			expect(d.held.size).toBe(0);
		});

		test('Skip and no motion show the latest view, and run what waited', () => {
			const { d } = director();
			const shown: string[] = [];
			d.play(story(step('a1', 1)), 'A');
			d.whenShown(() => shown.push('x'));
			d.skip();
			expect(d.scene).toBe(null);
			expect(shown).toEqual(['x']);
			const still = director(false).d;
			still.play(story(step('a1', 1)), 'A');
			expect(still.scene).toBe(null);
			expect(still.note).toBe('All of it');
		});

		test('your next small move finishes the last one: the live view never leaves', () => {
			const { d, advance } = director();
			const mine = (id: string) => ({ ...story(step(id, 0)), aside: true, own: true });
			d.play(mine('a'), 'A');
			advance(300);
			d.play(mine('b'), 'B');
			expect(d.scene).toBeNull();
			expect(d.step?.id).toBe('b');
			advance(1000);
			expect(d.playing).toBe(false);
		});

		test('an aside plays over the live view, until a story waits behind it', () => {
			const { d, advance } = director();
			const ran: string[] = [];
			d.play({ ...story(step('t1', 1)), aside: true }, 'T');
			expect(d.scene).toBe(null);
			d.whenShown(() => ran.push('now'));
			expect(ran).toEqual(['now']);
			d.play(story(step('y1', 2)), 'Y');
			// the live view belongs to the next scene now: the aside's update shows meanwhile
			expect(d.scene).toBe('T');
			advance(1000);
			expect(d.scene).toBe('Y');
		});

		test('held keys apply when their story starts, and far behind drops to the newest', () => {
			const { d } = director();
			d.play(story(step('a1', 1)), 'A');
			d.play(story(step('b1', 2, { hold: { 'lot:2': 'old' } })), 'B');
			// B's update is not shown yet, so nothing of it needs holding
			expect(d.held.has('lot:2')).toBe(false);
			d.play(story(step('c1', 1)), 'C');
			d.play(story(step('d1', 1)), 'D');
			d.play(story(step('e1', 1)), 'E');
			expect(d.step?.id).toBe('e1');
			expect(d.scene).toBe('E');
		});
	});
});
