import { describe, expect, test } from 'bun:test';
import views from '#lib/design/marchwall-views.json' with { type: 'json' };
import type { Part, Story } from '#lib/design/motion/story.js';
import type { Event, Follower, PublicView } from '#lib/engine/marchwall.js';
import { MARCHWALL_SOUNDS } from './sound-ids.js';
import { endCue, storyFor, type Scene } from './story.js';
import { followerKey, FOLLOWERS, heldView, KEY } from './told.js';

const base = views.place.public as unknown as PublicView;
const who = (s: number) => ['You', 'Ada', 'Basil'][s];
const t = { me: 0, who };
const knight = (seat: number, tile: number): Follower => ({ seat, tile, piece: { town: 0 } });
const n = base.board.length;

/** `base`, then an update with these events; `patch` is what they left behind. */
function update(events: Event[], patch: Partial<PublicView> = {}) {
	const was: PublicView = { ...base, followers: [], supply: [7, 7, 7], turn: 1 };
	const now: PublicView = {
		...was,
		turn: 2,
		drawn: 5,
		events: [...was.events, ...events],
		seq: was.seq + events.length,
		...patch
	};
	return { was, now, story: storyFor(was, now, t) as Story };
}
const placed = (seat: number): Event => ({ kind: 'placed', seat, x: 9, y: 9, tile: 0, rot: 0 });
const deployed = (seat: number): Event => ({ kind: 'deployed', seat, tile: n, piece: { town: 0 } });
const scored = (o: Partial<Extract<Event, { kind: 'scored' }>>): Event => ({
	kind: 'scored',
	feature: 'town',
	members: [
		{ tile: 0, piece: { town: 0 } },
		{ tile: n, piece: { town: 0 } }
	],
	points: 4,
	seats: [1],
	returned: [knight(1, n)],
	last: false,
	...o
});
const grown = { board: [...base.board, { x: 9, y: 9, tile: 0, rot: 0 }] };
const at = (parts: Part[], f: (p: Part) => boolean) => parts.find(f)!.at;
const reveals = (key: string) => (p: Part) => p.kind === 'reveal' && p.keys.includes(key);

describe('the order of a turn', () => {
	test('tile, then follower, then each finished feature as its own step, others’ pay before yours', () => {
		const { story } = update(
			[
				placed(1),
				deployed(1),
				scored({}),
				scored({
					feature: 'road',
					seats: [0, 2],
					points: 3,
					returned: [knight(0, 2), knight(2, 3)]
				})
			],
			grown
		);
		expect(story.steps.map((s) => s.title)).toEqual([
			'Ada lays a tile and sends a knight',
			'Ada’s town is finished, 2 tiles',
			'Basil and you share a road, finished, 2 tiles'
		]);
		const [lay, town, road] = story.steps;
		// the tile is down before its follower sets out, and the follower has arrived before the end
		const lands = at(lay.parts, reveals(KEY.tile(n)));
		const walks = at(lay.parts, (p) => p.kind === 'fly');
		expect(walks).toBeGreaterThan(lands + 400);
		expect(at(lay.parts, reveals(KEY.out(knight(1, n))))).toBeGreaterThan(walks);
		// lit first, then paid, then home
		for (const s of [town, road]) {
			const pay = at(s.parts, (p) => p.kind === 'tag');
			const paid = Math.max(
				...s.parts
					.filter((p) => p.kind === 'reveal' && p.keys[0].startsWith('pay'))
					.map((p) => p.at)
			);
			const home = at(s.parts, (p) => p.kind === 'fly');
			expect(at(s.parts, (p) => p.kind === 'board')).toBe(0);
			expect(pay).toBeGreaterThan(500);
			expect(home).toBeGreaterThan(paid);
			expect(s.ms).toBeGreaterThan(home + 900);
		}
		const tags = road.parts.filter((p) => p.kind === 'tag') as Extract<Part, { kind: 'tag' }>[];
		expect(tags.map((p) => p.seat)).toEqual([2, 0]);
		expect(tags[1].at - tags[0].at).toBeGreaterThan(700);
	});

	test('the next tile and whose turn it is wait for the whole story', () => {
		const { story, now, was } = update([placed(1), scored({ seats: [], returned: [] })], grown);
		expect(story.steps[0].hold).toHaveProperty(KEY.next, was.turn);
		for (const s of story.steps)
			expect(s.parts.some((p) => p.kind === 'reveal' && p.keys.includes(KEY.next))).toBe(false);
		const shown = heldView(now, new Map(Object.entries(story.steps[0].hold!)));
		expect(shown.drawn).toBeNull();
		expect(shown.turn).toBe(1);
	});

	test('your own tile and follower already lie there: they settle at once', () => {
		const { story } = update([placed(0), deployed(0)], grown);
		expect(story.steps[0].title).toBe('You lay a tile and send a knight');
		expect(at(story.steps[0].parts, reveals(KEY.tile(n)))).toBe(0);
		expect(story.steps[0].parts.some((p) => p.kind === 'fly')).toBe(false);
		expect(story.steps[0].ms).toBeLessThan(1300);
	});

	test('who held it is said when more than one player did', () => {
		const { story } = update(
			[placed(1), scored({ returned: [knight(1, n), knight(1, 0), knight(0, 2)] })],
			grown
		);
		expect(story.steps[1].sub).toBe('Ada holds it, 2 followers to your 1: +4');
	});

	test('a tile that fits nowhere is shown', () => {
		const { story } = update([{ kind: 'discarded', seat: 2, tile: 4 }]);
		expect(story.steps[0].title).toBe('This tile fits nowhere');
		expect(story.steps[0].parts.some((p) => p.kind === 'board')).toBe(true);
	});

	test('nothing new, a new game or a first view tells nothing', () => {
		expect(update([]).story).toBeNull();
		expect(storyFor(null, base, t)).toBeNull();
		expect(storyFor(base, { ...base, seq: 0 }, t)).toBeNull();
	});
});

describe('the final count', () => {
	test('feature by feature, the followers stay, and what paid no one is left out', () => {
		const stays = [knight(1, n), knight(0, 0)];
		const { story } = update(
			[
				placed(1),
				scored({ last: true, returned: [] }),
				scored({ last: true, returned: [], seats: [], points: 0 }),
				scored({ last: true, returned: [], seats: [0], points: 6 }),
				{ kind: 'finished' }
			],
			{ ...grown, followers: stays, phase: 'finished', drawn: null }
		);
		expect(story.steps.map((s) => s.title)).toEqual([
			'Ada lays a tile',
			'Ada’s town, 2 tiles',
			'Your town, 2 tiles'
		]);
		expect(story.steps.some((s) => s.parts.some((p) => p.kind === 'fly'))).toBe(false);
	});
});

describe('the map as told so far', () => {
	test('scores, followers at home and on the map move only with their step', () => {
		const { story, now } = update([placed(1), deployed(1), scored({})], {
			...grown,
			scores: [0, 4, 0]
		});
		const held = new Map(story.steps.flatMap((s) => Object.entries(s.hold ?? {})));
		const start = heldView(now, held);
		expect(start.scores[1]).toBe(0);
		expect(start.followers).toEqual([]);
		held.delete(KEY.out(knight(1, n)));
		const sent = heldView(now, held);
		expect(sent.followers.map(followerKey)).toEqual([`${n}:town0`]);
		expect(sent.supply[1]).toBe(FOLLOWERS - 1);
		held.delete(KEY.home(2));
		expect(heldView(now, held).supply[1]).toBe(FOLLOWERS);
		expect(heldView(now, new Map()).scores[1]).toBe(4);
	});
});

test('every step ends after its parts, and only the pack’s own sounds play', () => {
	const ids = new Set<string>(MARCHWALL_SOUNDS);
	const { story } = update(
		[
			placed(2),
			deployed(2),
			scored({}),
			scored({ feature: 'priory', points: 9 }),
			scored({ seats: [] })
		],
		grown
	);
	for (const s of story.steps)
		for (const p of s.parts) {
			expect(p.at).toBeLessThanOrEqual(s.ms);
			if (p.kind === 'cue') for (const c of p.cues) expect(ids.has(c.id)).toBe(true);
			if (p.kind === 'board') expect((p.data as Scene).kind).toBe('score');
		}
	expect(endCue([{ seat: 0, score: 9, rank: 1 }], 0).id).toBe('ui.win');
	expect(endCue([{ seat: 0, score: 9, rank: 2 }], 0).id).toBe('ui.lose');
});
