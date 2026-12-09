import { describe, expect, test } from 'bun:test';
import views from '#lib/design/briarwood-views.json';
import type { PublicView, Stage, Turn } from '#lib/engine/briarwood.js';
import { turnTrack } from './track.js';

const all = views as unknown as Record<string, { public: PublicView }>;
const pubOf = (id: string) => all[id].public;
/** The view with the turn moved to this stage (and turn fields). */
function at(pub: PublicView, stage: Stage, more: Partial<Turn> = {}): PublicView {
	return { ...pub, turn: { ...pub.turn!, stage, ...more } };
}
const states = (t: ReturnType<typeof turnTrack>) => t.map((p) => `${p.label}:${p.state ?? '-'}`);
const now = (t: ReturnType<typeof turnTrack>) => t.find((p) => p.state === 'now');

describe('where the turn is', () => {
	const eyrie = pubOf('eyrie');
	const seat = eyrie.turn!.seat;

	test('the phases before are done, the one played is now', () => {
		expect(states(turnTrack(at(eyrie, { type: 'dawn', step: 1 })))).toEqual([
			'Dawn:now',
			'Day:-',
			'Dusk:-'
		]);
		expect(states(turnTrack(at(eyrie, { type: 'day' })))).toEqual([
			'Dawn:done',
			'Day:now',
			'Dusk:-'
		]);
		expect(states(turnTrack(at(eyrie, { type: 'dusk', step: 0 })))).toEqual([
			'Dawn:done',
			'Day:done',
			'Dusk:now'
		]);
	});

	test('the current phase lists the faction’s steps, the engine’s step lit', () => {
		const dawn = now(turnTrack(at(eyrie, { type: 'dawn', step: 1 })))!;
		expect(dawn.steps!.map((s) => [s.label, s.state])).toEqual([
			['If your hand is empty', 'done'],
			['Add to the Edict', 'now'],
			['New eyrie', undefined]
		]);
		// past the numbered steps, every step is behind
		const free = now(turnTrack(at(eyrie, { type: 'dawnFree' })))!;
		expect(free.steps!.every((s) => s.state === 'done')).toBe(true);
		// a phase just starting is on its first step
		const start = now(turnTrack(at(eyrie, { type: 'duskStart' })))!;
		expect(start.steps![0].state).toBe('now');
	});

	test('Day: crafting first, then the Edict column by column', () => {
		const crafting = now(turnTrack(at(eyrie, { type: 'day' }, { crafting: true, column: 0 })))!;
		expect(crafting.steps!.map((s) => s.state)).toEqual(['now', undefined]);
		const moving = now(
			turnTrack(
				at(
					eyrie,
					{ type: 'day' },
					{ crafting: false, column: 1, todo: [{ column: 'move', card: null }] }
				)
			)
		)!;
		const edict = moving.steps![1];
		expect([moving.steps![0].state, edict.state]).toEqual(['done', 'now']);
		expect(edict.parts!.map((p) => `${p.label}:${p.state ?? '-'}`)).toEqual([
			'Recruit:done',
			'Move:now',
			'Battle:-',
			'Build:-'
		]);
	});

	test('it follows the seat whose turn it is, and is empty outside play', () => {
		const marquise = pubOf('marquise');
		const day = now(turnTrack(at(marquise, { type: 'day' }, { crafting: false })))!;
		expect(day.steps!.map((s) => [s.label, s.state])).toEqual([
			['Craft', 'done'],
			['Three actions', 'now']
		]);
		expect(turnTrack({ ...eyrie, turn: null })).toEqual([]);
		expect(turnTrack({ ...eyrie, phase: { type: 'over' } })).toEqual([]);
		expect(seat).toBeGreaterThanOrEqual(0);
	});
});
