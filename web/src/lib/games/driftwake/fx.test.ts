import { describe, expect, it } from 'bun:test';
import type { Event } from '#lib/engine/driftwake.js';
import { FX_BACKLOG, fxOfEvents, nowAt, runSeatAt, seatAt } from './fx.js';

describe('fxOfEvents', () => {
	it('maps key contract and seat events to anchored quiet effects', () => {
		const events: Event[] = [
			{ type: 'launched', contract: 0, shares: [] },
			{ type: 'played', seat: 0, face: 0, kind: 'reactor' },
			{ type: 'done', contract: 0, success: true },
			{ type: 'paid', seat: 0, prestige: 2, credits: 3 },
			{ type: 'claimed', seat: 1, objective: 2 }
		];
		const calls = fxOfEvents(events);
		expect(calls.map((c) => [c.id, c.at, c.quiet])).toEqual([
			['beam', nowAt(), true],
			['settle', runSeatAt(0), true],
			['burst', nowAt(), true],
			['beam', seatAt(0), true],
			['burst', seatAt(1), true]
		]);
	});

	it('skips effects when catching up a large backlog', () => {
		const many: Event[] = Array.from({ length: FX_BACKLOG + 1 }, () => ({
			type: 'played',
			seat: 0,
			face: 0,
			kind: 'reactor'
		}));
		expect(fxOfEvents(many)).toEqual([]);
	});
});
