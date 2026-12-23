import { expect, test } from 'bun:test';
import views from '#lib/design/taproom-views.json';
import type { PublicView } from '#lib/engine/taproom.js';
import { smallCues } from './sounds.js';

const plan = views.plan.public as unknown as PublicView;
const copy = (v: PublicView) => structuredClone(v);

test('a die set down and taken back sound different', () => {
	const now = copy(plan);
	const die = now.players[0].dice.find((d) => !d.at)!;
	die.at = { type: 'cashbox' };
	const down = smallCues(plan, now, 0);
	expect(down.map((c) => c.id)).toEqual(['taproom.place']);
	expect(smallCues(now, plan, 0)[0].rate).toBeLessThan(down[0].rate!);
});

test('others placing dice is silent; everyone taking from a coaster is heard, others quieter', () => {
	const now = copy(plan);
	now.players[1].dice.forEach((d) => (d.at = d.at ? null : { type: 'monk' }));
	expect(smallCues(plan, now, 0)).toEqual([]);
	const draft = views.draft.public as unknown as PublicView;
	const next = copy(draft);
	for (const s of [0, 1])
		next.players[s].dice.push({ id: 90 + s, value: 3, white: true, at: null });
	const cues = smallCues(draft, next, 0);
	expect(cues.map((c) => c.id)).toEqual(['taproom.pick', 'taproom.pick']);
	expect(cues[1].gain).toBeLessThan(cues[0].gain!);
});
